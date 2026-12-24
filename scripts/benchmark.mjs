// Stage 3, step 1: measures how a model performs on real postings from the database: a local Ollama model, or a hosted one.
// Usage (stack and Ollama running):
//   node scripts/benchmark.mjs --provider anthropic --model claude-haiku-5-5 --prompt v3 --no-trim [--effort low] [--max-usd 1]
//     needs npm install and ANTHROPIC_API_KEY in .env, and costs money: it sends the text of the postings to the API
//   node scripts/benchmark.mjs --model qwen3:4b [--prompt v1|v2|v3] [--sample evals/eval-set.v1.json] [--n 100] [--ctx 8192] [--trim 4000 | --no-trim] [--limit 3]
// Writes per-posting details (with extractions) to data/benchmark/ (git-ignored) and a summary without
// posting text to evals/runs/. The sample ids are fixed in evals/benchmark-sample.json for repeatability.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, loadPrompt, modelCaller, PRICES } from './extraction-client.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'true' : all[i + 1]]);
  return acc;
}, []));
const PROVIDER = args.provider ?? 'ollama';
const HOSTED = PROVIDER !== 'ollama';
const MODEL = args.model ?? 'qwen3:4b';
const EFFORT = args.effort ?? 'low';
const N = Number(args.n ?? 100);
const CTX = Number(args.ctx ?? 8192);
const TRIM = Number(args.trim ?? 4000);
const NO_TRIM = args['no-trim'] === 'true';
const PROMPT = args.prompt ?? 'v1';
const LIMIT = args.limit ? Number(args.limit) : null;
const OLLAMA = args.ollama ?? 'http://localhost:11434';
const PER_FAMILY = Math.ceil(N / 6);

// ---------------------------------------------------------------- database
const env = loadEnv();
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

// ---------------------------------------------------------------- calls
const { schema, buildMessages } = loadPrompt(PROMPT);
const callModel = await modelCaller({ provider: PROVIDER, model: MODEL, schema, ctx: CTX, url: OLLAMA, effort: EFFORT, maxUsd: Number(args['max-usd'] ?? 1) });

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
// The set name goes in the file names when it is not the default benchmark sample, so runs on different sets do not
// overwrite each other, even when they start in the same second.
const setTag = args.sample ? `-${path.basename(samplePath, '.json')}` : '';
const detailDir = path.join(root, 'data', 'benchmark');
fs.mkdirSync(detailDir, { recursive: true });
const detailPath = path.join(detailDir, `${stamp}-${MODEL.replace(/[:/]/g, '_')}-prompt-${PROMPT}${HOSTED ? `-${EFFORT}` : ''}${setTag}.jsonl`);
const write = (row) => fs.appendFileSync(detailPath, JSON.stringify(row) + '\n');

console.log(`Model ${MODEL} | prompt ${PROMPT} | ${HOSTED ? `effort ${EFFORT}` : `ctx ${CTX}`} | trim ${NO_TRIM ? 'off' : `${TRIM} chars`} | ${toRun.length} postings | details: ${path.relative(root, detailPath)}`);
const warmUp = await callModel(buildMessages({ title: 'warm-up' }, '')).catch((e) => {
  // A hosted model that fails here (key, credit, request) would fail on every posting.
  if (HOSTED) throw e;
  console.log('warm-up failed:', e.message);
});

// Two passes: all full postings first, then the trimmed ones. Running a trimmed posting right after its full
// version would let Ollama reuse the cached prompt prefix and make the trimmed call look much faster than it is.
const tasks = [
  ...toRun.map((job, i) => ({ i, job, variant: 'full', description: job.description })),
  ...toRun.map((job, i) => ({ i, job, variant: 'trimmed', description: (job.description ?? '').slice(0, TRIM) }))
    .filter((t) => !NO_TRIM && (t.job.description ?? '').length > TRIM),
];
const rows = [];
const runTask = async ({ i, job, variant, description }) => {
  const family = job.source.split(':')[0];
  {
    let r;
    try { r = await callModel(buildMessages(job, description)); } catch (e) { r = { valid: false, errors: [`call failed: ${e.message}`] }; }
    const row = { i, source: job.source, family, source_job_id: job.source_job_id, variant, desc_chars: (description ?? '').length,
      over_4096: (r.prompt_tokens ?? 0) > 4096, at_ctx_limit: !HOSTED && (r.prompt_tokens ?? 0) >= CTX - 8, model: MODEL, prompt: PROMPT, ...(HOSTED ? { effort: EFFORT } : {}), ...r };
    rows.push(row);
    write(row);
    console.log(`${String(i + 1).padStart(3)}/${toRun.length} ${family.padEnd(14)} ${variant.padEnd(7)} ${String(row.desc_chars).padStart(6)} chars `
      + `${String(row.prompt_tokens ?? '-').padStart(5)} tok in ${String(row.output_tokens ?? '-').padStart(4)} out `
      + `${(row.total_s ?? 0).toFixed(1).padStart(5)} s ${row.valid ? 'OK' : 'INVALID ' + row.errors.join('; ')}`);
  }
};
// A hosted model answers several postings at once. The local one goes one by one: in parallel they would share the GPU.
const queue = [...tasks];
await Promise.all(Array.from({ length: HOSTED ? 4 : 1 }, async () => { while (queue.length) await runTask(queue.shift()); }));
rows.sort((a, b) => (a.variant === b.variant ? a.i - b.i : a.variant === 'full' ? -1 : 1));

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
lines.push(`Muestra: ${full.length} avisos de \`${path.relative(root, samplePath).split(path.sep).join('/')}\` · prompt ${PROMPT} · ${HOSTED ? `esfuerzo ${EFFORT}, razonamiento adaptativo; la API no acepta temperatura, así que dos corridas pueden diferir` : `num_ctx ${CTX} · temperatura 0 · think false`}.`, '');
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
if (!HOSTED) lines.push(`- Entradas de más de 4.096 tokens (se cortarían con el contexto por defecto de Ollama): ${full.filter((r) => r.over_4096).length}`);
if (!HOSTED) lines.push(`- Entradas que llegaron al límite de ${CTX}: ${full.filter((r) => r.at_ctx_limit).length}`);
lines.push(`- Tiempo total de la muestra: ${f1(full.reduce((a, r) => a + (r.total_s ?? 0), 0) / 60)} min`, '');
const cost = stats(full.map((r) => r.cost_usd));
if (HOSTED) {
  const total = [warmUp, ...rows].reduce((a, r) => a + (r?.cost_usd ?? 0), 0);
  const p = PRICES[MODEL];
  lines.push('## Costo', '', `- Por aviso: media USD ${cost.mean?.toFixed(6) ?? '-'}, máximo USD ${cost.max?.toFixed(6) ?? '-'}`);
  lines.push(`- Total de la corrida, con la llamada de calentamiento: USD ${total.toFixed(4)}`);
  lines.push(`- Tokens de entrada leídos de la caché: ${full.reduce((a, r) => a + (r.cache_read_tokens ?? 0), 0)} de ${full.reduce((a, r) => a + (r.prompt_tokens ?? 0), 0)}`);
  lines.push(`- Precio usado, verificado el ${p.checked}: USD ${p.input} por millón de tokens de entrada, ${p.output} de salida, ${p.cache_write} al escribir la caché y ${p.cache_read} al leerla`, '');
}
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
lines.push(`- Acumulado actual (${psqlJson('SELECT json_build_array(count(*)) FROM jobs')[0]} avisos) a la media medida: ${f1((tFull.mean ?? 0) * psqlJson('SELECT json_build_array(count(*)) FROM jobs')[0] / 3600)} h, una sola vez${HOSTED && cost.mean ? `, y USD ${(cost.mean * psqlJson('SELECT json_build_array(count(*)) FROM jobs')[0]).toFixed(2)} si todos pasaran por el modelo` : ''}.`);
lines.push('- Por día: depende de los avisos nuevos diarios, que se miden comparando corridas de días distintos.');

const summaryDir = path.join(root, 'evals', 'runs');
fs.mkdirSync(summaryDir, { recursive: true });
const summaryPath = path.join(summaryDir, `${stamp.slice(0, 10)}-benchmark-${MODEL.replace(/[:/]/g, '-')}-prompt-${PROMPT}${HOSTED ? `-${EFFORT}` : ''}${setTag}${LIMIT ? '-dry-run' : ''}.md`);
fs.writeFileSync(summaryPath, lines.join('\n') + '\n');
console.log(`\nSummary: ${path.relative(root, summaryPath)}`);
