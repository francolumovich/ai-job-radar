// Compares the pipeline's scores with the scores the rubric gives from the reference labels.
//   pipeline: lib/eligibility.mjs on raw_payload + lib/extraction-rules.mjs on a model run -> lib/scoring.mjs
//   rubric:   the labels (eligibility, seniority, years, AI, AI tools) -> lib/scoring.mjs
// Both sides use the model's stack, because the stack is not labeled, so a difference comes from the other fields.
// Usage (stack running): node scripts/eval-scoring.mjs --labels evals/labels/eval-set.v1.reference.jsonl
//   --run data/benchmark/<v3 run>.jsonl [--criteria config/criteria.local.json] [--out evals/runs/<name>.md]
//   or --from-db [--pipeline v3] instead of --run: the pipeline side is what the n8n workflow stored in extractions
//   (latest row per posting), so the comparison covers the workflow itself.
// The output has keys, decisions and points only; no posting text.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eligibilityFromSource } from '../lib/eligibility.mjs';
import { finalizeExtraction } from '../lib/extraction-rules.mjs';
import { scorePosting } from '../lib/scoring.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const labelsPath = path.resolve(root, opt('labels', 'evals/labels/eval-set.v1.reference.jsonl'));
const FROM_DB = argv.includes('--from-db');
const PIPELINE = opt('pipeline', 'v3.1');
const runPath = FROM_DB ? null : path.resolve(root, opt('run', ''));
const criteria = JSON.parse(fs.readFileSync(path.resolve(root, opt('criteria', 'config/criteria.local.json')), 'utf8'));
const out = opt('out', null);

const readJsonl = (p) => fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
const labels = new Map(readJsonl(labelsPath).map((l) => [l.key, l]));
const run = FROM_DB ? new Map() : new Map(readJsonl(runPath).filter((r) => r.variant === 'full' && r.extraction).map((r) => [`${r.source}/${r.source_job_id}`, r.extraction]));
const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const keys = [...labels.keys()].map((k) => `'${k.replace(/'/g, "''")}'`).join(',');
const jobs = new Map(JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', env.POSTGRES_USER, '-d', env.JOBRADAR_DB || 'jobradar', '-tA', '-c',
  `SELECT json_agg(json_build_object('key', source || '/' || source_job_id, 'source', source, 'title', title, 'description', description, 'raw', raw_payload, 'location', location_raw))
   FROM jobs WHERE source || '/' || source_job_id IN (${keys})`], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim()).map((j) => [j.key, j]));

const stored = new Map();
if (FROM_DB) {
  const q = `SELECT json_agg(x) FROM (SELECT DISTINCT ON (source, source_job_id) source || '/' || source_job_id AS key, model, decision, score,
      discard_reason, score_breakdown, final FROM extractions WHERE pipeline_version = '${PIPELINE.replace(/'/g, "''")}' AND source || '/' || source_job_id IN (${keys})
      ORDER BY source, source_job_id, created_at DESC) x`;
  const out = execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', env.POSTGRES_USER, '-d', env.JOBRADAR_DB || 'jobradar', '-tA', '-c', q],
    { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim();
  for (const r of JSON.parse(out || 'null') ?? []) stored.set(r.key, r);
}

const rows = [];
for (const [key, label] of labels) {
  const job = jobs.get(key);
  let pipeline;
  let finalized;
  if (FROM_DB) {
    const r = stored.get(key);
    if (!job || !r) continue;
    finalized = r.final ?? { stack: [] };
    // Rows before 2026-11-30 kept the stack detail under `stack`, overwriting the points; later rows use stack_detail.
    const { notes, stack_detail: _detail, ...breakdown } = r.score_breakdown ?? {};
    if (typeof breakdown.stack === 'object') delete breakdown.stack;
    pipeline = { decision: r.decision, score: r.score, discard_reason: r.discard_reason, breakdown: r.score_breakdown ? breakdown : null, model: r.model };
  } else {
    const model = run.get(key);
    if (!job || !model) continue;
    finalized = finalizeExtraction(model, job);
    pipeline = scorePosting({ eligibility: eligibilityFromSource(job.source, job.raw, job), extraction: finalized, location: job.location,
      title: job.title, description: job.description }, criteria);
  }
  const goldEligibility = { decided: label.remote_eligibility !== 'unknown', modality: label.modality, remote_eligibility: label.remote_eligibility,
    eligible_from_argentina: label.eligible_from_argentina, confidence: 'high' };
  const goldLocation = label.office_cities?.length ? label.office_cities.join(', ') : job.location;
  const gold = scorePosting({ eligibility: goldEligibility, location: goldLocation, title: job.title, description: job.description,
    role: label.is_dev_role === undefined ? undefined : label.is_dev_role ? 'dev' : 'not_dev', extraction: {
    seniority: label.seniority, years_required: label.years_required, stack: finalized.stack,
    ai_component: label.ai_component, ai_tools_required: label.ai_tools_required ?? false } }, criteria);
  rows.push({ key, pipeline, gold });
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)} %` : '–');
const same = rows.filter((r) => r.pipeline.decision === r.gold.decision);
const goldPick = rows.filter((r) => ['apply', 'review'].includes(r.gold.decision));
const pipePick = rows.filter((r) => ['apply', 'review'].includes(r.pipeline.decision));
const both = goldPick.filter((r) => ['apply', 'review'].includes(r.pipeline.decision));
const scored = rows.filter((r) => r.gold.decision !== 'discard' && r.pipeline.decision !== 'discard');
const sameScore = scored.filter((r) => r.pipeline.score === r.gold.score);
const count = (list, side) => list.reduce((a, r) => ((a[r[side].decision] = (a[r[side].decision] ?? 0) + 1), a), {});

const lines = [];
const say = (s = '') => lines.push(s);
say(`# Puntaje: pipeline contra rúbrica — ${new Date().toISOString().slice(0, 10)}`);
say();
const source = FROM_DB ? `tabla \`extractions\` (${PIPELINE}), lo que guardó el workflow de n8n` : `corrida \`${path.basename(runPath, '.jsonl')}\``;
say(`Etiquetas \`${path.relative(root, labelsPath).split(path.sep).join('/')}\`, ${source}, ${rows.length} avisos. Los dos lados usan el stack del modelo.`);
if (FROM_DB) say(`Pasaron por el modelo ${rows.filter((r) => r.pipeline.model !== 'rules').length}; las reglas descartaron antes del modelo ${rows.filter((r) => r.pipeline.model === 'rules').length}.`);
say();
say('| Medida | Valor |');
say('|---|---|');
say(`| Misma decisión (descartar, postular, revisar, saltear) | ${same.length} de ${rows.length} (${pct(same.length, rows.length)}) |`);
say(`| Mismo puntaje, entre los que ninguno descarta | ${sameScore.length} de ${scored.length} (${pct(sameScore.length, scored.length)}) |`);
say(`| Para postular o revisar según la rúbrica | ${goldPick.length} |`);
say(`| … y también según el pipeline | ${both.length} |`);
say(`| Para postular o revisar según el pipeline | ${pipePick.length} |`);
say();
say(`Decisiones según la rúbrica: ${JSON.stringify(count(rows, 'gold'))}. Según el pipeline: ${JSON.stringify(count(rows, 'pipeline'))}.`);
say();
say('Diferencias (rúbrica → pipeline):');
for (const r of rows.filter((x) => x.pipeline.decision !== x.gold.decision || (x.pipeline.decision !== 'discard' && x.pipeline.score !== x.gold.score))) {
  const g = r.gold; const p = r.pipeline;
  const show = (s) => (s.decision === 'discard' ? `descartar (${s.discard_reason})` : `${s.decision} ${s.score} ${JSON.stringify(s.breakdown)}`);
  say(`- \`${r.key}\`: ${show(g)} → ${show(p)}`);
}
say();
say('Avisos para postular o revisar según la rúbrica:');
for (const r of goldPick) say(`- \`${r.key}\`: ${r.gold.decision} ${r.gold.score}; pipeline ${r.pipeline.decision}${r.pipeline.decision === 'discard' ? ` (${r.pipeline.discard_reason})` : ` ${r.pipeline.score}`}`);

const text = lines.join('\n') + '\n';
if (out) { fs.writeFileSync(path.resolve(root, out), text); console.log(`Wrote ${out}`); }
process.stdout.write(text);
