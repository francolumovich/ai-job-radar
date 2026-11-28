// Stage 3, step 1: measures how a local Ollama model performs on real postings from the database.
// Usage (stack and Ollama running):
//   node scripts/benchmark.mjs --model qwen3:4b [--prompt v1|v2|v3] [--sample evals/eval-set.v1.json] [--n 100] [--ctx 8192] [--trim 4000 | --no-trim] [--limit 3]
// Writes per-posting details (with extractions) to data/benchmark/ (git-ignored) and a summary without
// posting text to evals/runs/. The sample ids are fixed in evals/benchmark-sample.json for repeatability.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'true' : all[i + 1]]);
  return acc;
}, []));
const MODEL = args.model ?? 'qwen3:4b';
const N = Number(args.n ?? 100);
const CTX = Number(args.ctx ?? 8192);
const TRIM = Number(args.trim ?? 4000);
const NO_TRIM = args['no-trim'] === 'true';
const PROMPT = args.prompt ?? 'v1';
if (!['v1', 'v2', 'v3'].includes(PROMPT)) throw new Error('--prompt must be v1, v2 or v3');
const LIMIT = args.limit ? Number(args.limit) : null;
const OLLAMA = args.ollama ?? 'http://localhost:11434';
const PER_FAMILY = Math.ceil(N / 6);

// ---------------------------------------------------------------- database
const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const psqlJson = (sql) => {
  const out = execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', env.POSTGRES_USER,
    '-d', env.JOBRADAR_DB || 'jobradar', '-tA', '-c', sql], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return JSON.parse(out.trim() || 'null');
};

const samplePath = path.resolve(root, args.sample ?? 'evals/benchmark-sample.json');
let sample;
if (fs.existsSync(samplePath)) {
  sample = JSON.parse(fs.readFileSync(samplePath, 'utf8')).jobs;
} else {
  // Hash-based order: stable across runs, unlike random(), and independent of physical row order.
  sample = psqlJson(`
    WITH ranked AS (
      SELECT source, source_job_id, split_part(source, ':', 1) AS family,
             row_number() OVER (PARTITION BY split_part(source, ':', 1)
                                ORDER BY md5(source || '/' || source_job_id || '/benchmark-v1')) AS rn
      FROM jobs)
    SELECT json_agg(json_build_object('source', source, 'source_job_id', source_job_id) ORDER BY family, rn)
    FROM ranked WHERE rn <= ${PER_FAMILY}`).slice(0, N);
  fs.mkdirSync(path.dirname(samplePath), { recursive: true });
  fs.writeFileSync(samplePath, JSON.stringify({ created: new Date().toISOString(), rule: `first ${PER_FAMILY} per source family by md5(source/source_job_id/benchmark-v1)`, jobs: sample }, null, 2) + '\n');
}
const keys = sample.map((j) => `('${j.source.replace(/'/g, "''")}','${j.source_job_id.replace(/'/g, "''")}')`).join(',');
const jobs = psqlJson(`SELECT json_agg(json_build_object('source', source, 'source_job_id', source_job_id, 'title', title,
  'company', company, 'location_raw', location_raw, 'description', description))
  FROM jobs WHERE (source, source_job_id) IN (${keys})`);
const toRun = LIMIT ? jobs.slice(0, LIMIT) : jobs;

// ---------------------------------------------------------------- prompt and validation
// v1: one user message with instructions, schema and posting. v2: instructions and schema in a constant system
// message (its processing can be reused across postings) and the posting alone in the user message.
const schemaFile = PROMPT === 'v1' ? 'extraction.schema.json' : `extraction.${PROMPT}.schema.json`;
const schemaText = fs.readFileSync(path.join(root, 'schemas', schemaFile), 'utf8');
const schema = JSON.parse(schemaText);
const postingText = (job, description) =>
  `Title: ${job.title}\nCompany: ${job.company ?? ''}\nLocation: ${job.location_raw ?? ''}\n\n${description ?? ''}`;
let buildMessages;
if (PROMPT === 'v1') {
  const template = fs.readFileSync(path.join(root, 'prompts', 'extraction.v1.md'), 'utf8');
  buildMessages = (job, description) => [{ role: 'user', content: template.replace('{{SCHEMA}}', schemaText).replace('{{POSTING}}', postingText(job, description)) }];
} else {
  const system = fs.readFileSync(path.join(root, 'prompts', `extraction.${PROMPT}.system.md`), 'utf8').replace('{{SCHEMA}}', schemaText);
  buildMessages = (job, description) => [
    { role: 'system', content: system },
    { role: 'user', content: `<posting>\n${postingText(job, description)}\n</posting>` },
  ];
}

const validate = (data) => {
  const errors = [];
  for (const f of schema.required) if (!(f in data)) errors.push(`missing ${f}`);
  for (const k of Object.keys(data)) if (!(k in schema.properties)) errors.push(`unexpected ${k}`);
  for (const [f, def] of Object.entries(schema.properties)) {
    if (!(f in data)) continue;
    const v = data[f];
    const types = [].concat(def.type);
    const typeOk = types.some((t) => (t === 'null' && v === null) || (t === 'integer' && Number.isInteger(v))
      || (t === 'array' && Array.isArray(v)) || (t !== 'integer' && t !== 'array' && t !== 'null' && typeof v === t));
    if (!typeOk) errors.push(`${f} has type ${v === null ? 'null' : typeof v}`);
    if (def.enum && !def.enum.includes(v)) errors.push(`${f}=${v} not allowed`);
  }
  return errors;
};

// ---------------------------------------------------------------- calls
const callOllama = async (messages) => {
  const t0 = performance.now();
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, stream: false, think: false, keep_alive: '15m', format: schema,
      options: { temperature: 0, num_ctx: CTX }, messages }),
  });
  const body = await res.json();
  const wallMs = performance.now() - t0;
  if (!res.ok || body.error) throw new Error(body.error || `HTTP ${res.status}`);
  let data = null; let errors;
  try { data = JSON.parse(body.message.content); errors = validate(data); } catch (e) { errors = [`not JSON: ${e.message}`]; }
  return {
    wall_s: wallMs / 1000,
    total_s: body.total_duration / 1e9,
    load_s: (body.load_duration ?? 0) / 1e9,
    prompt_tokens: body.prompt_eval_count ?? null,
    prompt_s: (body.prompt_eval_duration ?? 0) / 1e9,
    output_tokens: body.eval_count ?? null,
    output_s: (body.eval_duration ?? 0) / 1e9,
    valid: errors.length === 0,
    errors,
    extraction: data,
  };
};

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const detailDir = path.join(root, 'data', 'benchmark');
fs.mkdirSync(detailDir, { recursive: true });
const detailPath = path.join(detailDir, `${stamp}-${MODEL.replace(/[:/]/g, '_')}-prompt-${PROMPT}.jsonl`);
const write = (row) => fs.appendFileSync(detailPath, JSON.stringify(row) + '\n');

console.log(`Model ${MODEL} | prompt ${PROMPT} | ctx ${CTX} | trim ${NO_TRIM ? 'off' : `${TRIM} chars`} | ${toRun.length} postings | details: ${path.relative(root, detailPath)}`);
await callOllama(buildMessages({ title: 'warm-up' }, '')).catch((e) => console.log('warm-up failed:', e.message));

// Two passes: all full postings first, then the trimmed ones. Running a trimmed posting right after its full
// version would let Ollama reuse the cached prompt prefix and make the trimmed call look much faster than it is.
const tasks = [
  ...toRun.map((job, i) => ({ i, job, variant: 'full', description: job.description })),
  ...toRun.map((job, i) => ({ i, job, variant: 'trimmed', description: (job.description ?? '').slice(0, TRIM) }))
    .filter((t) => !NO_TRIM && (t.job.description ?? '').length > TRIM),
];
const rows = [];
for (const { i, job, variant, description } of tasks) {
  const family = job.source.split(':')[0];
  {
    let r;
    try { r = await callOllama(buildMessages(job, description)); } catch (e) { r = { valid: false, errors: [`call failed: ${e.message}`] }; }
    const row = { i, source: job.source, family, source_job_id: job.source_job_id, variant, desc_chars: (description ?? '').length,
      over_4096: (r.prompt_tokens ?? 0) > 4096, at_ctx_limit: (r.prompt_tokens ?? 0) >= CTX - 8, ...r };
    rows.push(row);
    write(row);
    console.log(`${String(i + 1).padStart(3)}/${toRun.length} ${family.padEnd(14)} ${variant.padEnd(7)} ${String(row.desc_chars).padStart(6)} chars `
      + `${String(row.prompt_tokens ?? '-').padStart(5)} tok in ${String(row.output_tokens ?? '-').padStart(4)} out `
      + `${(row.total_s ?? 0).toFixed(1).padStart(5)} s ${row.valid ? 'OK' : 'INVALID ' + row.errors.join('; ')}`);
  }
}

// ---------------------------------------------------------------- summary
const stats = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!s.length) return { n: 0 };
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, mean: s.reduce((a, b) => a + b, 0) / s.length, p50: q(0.5), p90: q(0.9), max: s[s.length - 1] };
};
const f1 = (x) => (x == null ? '-' : x.toFixed(1));
const full = rows.filter((r) => r.variant === 'full');
const tFull = stats(full.map((r) => r.total_s));
const lines = [];
lines.push(`# Benchmark ${MODEL} — ${new Date().toISOString().slice(0, 10)}`, '');
lines.push(`Muestra: ${full.length} avisos de \`${path.relative(root, samplePath).split(path.sep).join('/')}\` · num_ctx ${CTX} · temperatura 0 · prompt ${PROMPT} · think false.`, '');
lines.push('## Descripción completa', '');
lines.push('| Métrica | Media | p50 | p90 | Máx |', '|---|---|---|---|---|');
for (const [label, key] of [['Tiempo por aviso (s)', 'total_s'], ['Tokens de entrada', 'prompt_tokens'], ['Tokens de salida', 'output_tokens'], ['Lectura del prompt (s)', 'prompt_s'], ['Generación (s)', 'output_s']]) {
  const s = stats(full.map((r) => r[key]));
  lines.push(`| ${label} | ${f1(s.mean)} | ${f1(s.p50)} | ${f1(s.p90)} | ${f1(s.max)} |`);
}
lines.push('', `- JSON válido según el esquema: ${full.filter((r) => r.valid).length}/${full.length}`);
const ex = full.map((r) => r.extraction).filter(Boolean);
const contradictory = ex.filter((e) => (e.modality === 'remote' && e.remote_eligibility === 'not_remote')
  || (['hybrid', 'onsite'].includes(e.modality) && ['argentina', 'latam', 'global'].includes(e.remote_eligibility)));
if (ex.some((e) => 'remote_eligibility' in e)) lines.push(`- Contradicciones modalidad/elegibilidad (remote + not_remote, o hybrid/onsite + elegibilidad remota): ${contradictory.length}/${ex.length}`);
lines.push(`- \`seniority: unknown\`: ${ex.filter((e) => e.seniority === 'unknown').length}/${ex.length}`);
lines.push(`- Largo medio de \`summary_es\`: ${f1(stats(ex.map((e) => (e.summary_es ?? '').split(/\s+/).filter(Boolean).length)).mean)} palabras`);
lines.push(`- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): ${full.filter((r) => r.over_4096).length}`);
lines.push(`- Entradas que llegaron al límite de ${CTX}: ${full.filter((r) => r.at_ctx_limit).length}`);
lines.push(`- Tiempo total de la muestra: ${f1(full.reduce((a, r) => a + (r.total_s ?? 0), 0) / 60)} min`, '');
lines.push('## Por fuente', '', '| Fuente | Avisos | Tiempo medio (s) | Tokens de entrada medios | JSON válido |', '|---|---|---|---|---|');
for (const fam of [...new Set(full.map((r) => r.family))]) {
  const rs = full.filter((r) => r.family === fam);
  lines.push(`| ${fam} | ${rs.length} | ${f1(stats(rs.map((r) => r.total_s)).mean)} | ${f1(stats(rs.map((r) => r.prompt_tokens)).mean)} | ${rs.filter((r) => r.valid).length}/${rs.length} |`);
}
const pairs = full.map((r) => [r, rows.find((t) => t.variant === 'trimmed' && t.source === r.source && t.source_job_id === r.source_job_id)]).filter(([, t]) => t);
if (pairs.length) {
  const saved = pairs.map(([r, t]) => (r.total_s ?? 0) - (t.total_s ?? 0));
  const same = (a, b, k) => JSON.stringify(a?.extraction?.[k]) === JSON.stringify(b?.extraction?.[k]);
  lines.push('', `## Recorte a ${TRIM} caracteres (${pairs.length} avisos más largos)`, '');
  lines.push(`- Tiempo ahorrado por aviso: media ${f1(stats(saved).mean)} s, p50 ${f1(stats(saved).p50)} s`);
  for (const k of ['modality', 'remote_eligibility', 'seniority', 'years_required', 'ai_component'].filter((f) => f in schema.properties)) {
    lines.push(`- \`${k}\` igual con y sin recorte: ${pairs.filter(([r, t]) => same(r, t, k)).length}/${pairs.length}`);
  }
  lines.push('', 'Que un campo cambie con el recorte no dice cuál de los dos es correcto: eso lo mide el set etiquetado de E5.');
}
lines.push('', '## Proyección', '');
lines.push(`- Acumulado actual (${psqlJson('SELECT json_build_array(count(*)) FROM jobs')[0]} avisos) a la media medida: ${f1((tFull.mean ?? 0) * psqlJson('SELECT json_build_array(count(*)) FROM jobs')[0] / 3600)} h, una sola vez.`);
lines.push('- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.');

const summaryDir = path.join(root, 'evals', 'runs');
fs.mkdirSync(summaryDir, { recursive: true });
// The set name goes in the file name when it is not the default benchmark sample, so runs on different sets
// on the same day do not overwrite each other.
const setTag = args.sample ? `-${path.basename(samplePath, '.json')}` : '';
const summaryPath = path.join(summaryDir, `${stamp.slice(0, 10)}-benchmark-${MODEL.replace(/[:/]/g, '-')}-prompt-${PROMPT}${setTag}${LIMIT ? '-dry-run' : ''}.md`);
fs.writeFileSync(summaryPath, lines.join('\n') + '\n');
console.log(`\nSummary: ${path.relative(root, summaryPath)}`);
