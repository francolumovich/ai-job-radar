// E5: scores model extractions against the reference labels of the evaluation set.
// Usage:
//   node scripts/eval-score.mjs --run data/benchmark/<file>.jsonl [--run <other>.jsonl ...]
//        [--labels evals/labels/eval-set.v1.reference.jsonl] [--out evals/runs/<name>.md]
// A run file is the per-posting detail that scripts/benchmark.mjs writes (only the "full" variant is scored).
// Postings of a run that have no label are ignored, so a run on an older sample is scored on the overlap.
// The output has no posting text: only counts, accuracies and posting keys.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const runs = argv.flatMap((a, i) => (a === '--run' ? [argv[i + 1]] : []));
const opt = (name, def) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : def; };
const labelsPath = path.resolve(root, opt('labels', 'evals/labels/eval-set.v1.reference.jsonl'));
const out = opt('out', null);
if (runs.length === 0) throw new Error('Pass at least one --run file');

const readJsonl = (p) => fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
const labels = new Map(readJsonl(labelsPath).map((l) => [l.key, l]));

// The field the scoring cares about most, derived the same way for labels and extractions.
const eligibleFromArgentina = (e) =>
  ['argentina', 'latam', 'global'].includes(e.remote_eligibility) ? true : e.remote_eligibility === 'unknown' ? null : false;
const FIELDS = {
  modality: (e) => e.modality,
  remote_eligibility: (e) => e.remote_eligibility,
  eligible_from_argentina: eligibleFromArgentina,
  seniority: (e) => e.seniority,
  years_required: (e) => e.years_required ?? null,
  ai_component: (e) => e.ai_component,
  // Scored only on hybrid and onsite postings (the label is null for remote ones). The model reports the office as
  // free text, so a match on the country or the main Argentine cities counts as "in Argentina".
  office_in_argentina: (e) => (['hybrid', 'onsite'].includes(e.modality)
    ? /argentin|buenos aires|c[oó]rdoba|rosario|mendoza|tandil|la plata|mar del plata/i.test(e.location_if_onsite ?? '')
    : null),
};
const SKIP_WHEN_LABEL_NULL = new Set(['office_in_argentina']);

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)} %` : '–');
const lines = [];
const say = (s = '') => lines.push(s);

say(`# Evaluación contra etiquetas — ${new Date().toISOString().slice(0, 10)}`);
say();
say(`Etiquetas: \`${path.relative(root, labelsPath).replace(/\\/g, '/')}\` (${labels.size} avisos). Se puntúan solo los avisos que tienen etiqueta.`);
say();

const results = runs.map((runPath) => {
  const rows = readJsonl(path.resolve(root, runPath)).filter((r) => r.variant === 'full' && r.extraction);
  const scored = rows.map((r) => ({ r, label: labels.get(`${r.source}/${r.source_job_id}`) })).filter((x) => x.label);
  const perField = {};
  for (const [f, get] of Object.entries(FIELDS)) {
    const rowsForField = SKIP_WHEN_LABEL_NULL.has(f) ? scored.filter(({ label }) => label[f] != null) : scored;
    const all = rowsForField.map(({ r, label }) => ({ ok: get(r.extraction) === label[f], high: label.confidence === 'high', key: label.key, got: get(r.extraction), want: label[f] }));
    perField[f] = { all, n: all.length, ok: all.filter((x) => x.ok).length, highN: all.filter((x) => x.high).length, highOk: all.filter((x) => x.high && x.ok).length };
  }
  // Eligibility errors that matter: the model says a posting is open to Argentina when it is not, or the reverse.
  const elig = perField.eligible_from_argentina.all;
  const falseOpen = elig.filter((x) => x.got === true && x.want === false);
  const missedOpen = elig.filter((x) => x.got !== true && x.want === true);
  return { runPath, n: scored.length, perField, falseOpen, missedOpen };
});

say('| Campo | ' + results.map((r) => `\`${path.basename(r.runPath, '.jsonl')}\``).join(' | ') + ' |');
say('|---|' + results.map(() => '---|').join(''));
say('| Avisos puntuados | ' + results.map((r) => r.n).join(' | ') + ' |');
for (const f of Object.keys(FIELDS)) {
  say(`| \`${f}\` | ` + results.map((r) => {
    const p = r.perField[f];
    return `${pct(p.ok, p.n)}${p.n !== r.n ? ` de ${p.n}` : ''} (alta confianza: ${pct(p.highOk, p.highN)})`;
  }).join(' | ') + ' |');
}
say('| Abiertos a Argentina por error | ' + results.map((r) => r.falseOpen.length).join(' | ') + ' |');
say('| Abiertos a Argentina no detectados | ' + results.map((r) => r.missedOpen.length).join(' | ') + ' |');
say();

for (const r of results) {
  say(`## \`${path.basename(r.runPath, '.jsonl')}\``);
  say();
  const confusion = {};
  for (const x of r.perField.remote_eligibility.all) {
    if (x.ok) continue;
    const k = `${x.want} → ${x.got}`;
    confusion[k] = (confusion[k] ?? 0) + 1;
  }
  say('Errores de `remote_eligibility` (etiqueta → modelo):');
  for (const [k, v] of Object.entries(confusion).sort((a, b) => b[1] - a[1])) say(`- ${k}: ${v}`);
  say();
  const sen = {};
  for (const x of r.perField.seniority.all) if (!x.ok) sen[`${x.want} → ${x.got}`] = (sen[`${x.want} → ${x.got}`] ?? 0) + 1;
  say('Errores de `seniority` (etiqueta → modelo):');
  for (const [k, v] of Object.entries(sen).sort((a, b) => b[1] - a[1])) say(`- ${k}: ${v}`);
  say();
}

const text = lines.join('\n') + '\n';
if (out) { fs.writeFileSync(path.resolve(root, out), text); console.log(`Wrote ${out}`); }
process.stdout.write(text);
