// Scores the structured-field eligibility rules (lib/eligibility.mjs) against the reference labels, alone and
// combined with a model run for the postings the rules leave undecided.
// Usage (stack running): node scripts/eval-rules.mjs [--labels evals/labels/eval-set.v1.reference.jsonl] [--run data/benchmark/<file>.jsonl ...] [--out evals/runs/<name>.md]
// The output lists posting keys and counts only, no posting text.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eligibilityFromSource } from '../lib/eligibility.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const runs = argv.flatMap((a, i) => (a === '--run' ? [argv[i + 1]] : []));
const outIdx = argv.indexOf('--out');
const out = outIdx >= 0 ? argv[outIdx + 1] : null;

const readJsonl = (p) => fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
const labelsIdx = argv.indexOf('--labels');
const labelsPath = path.resolve(root, labelsIdx >= 0 ? argv[labelsIdx + 1] : 'evals/labels/eval-set.v1.reference.jsonl');
const eligibleFromArgentinaLabel = (re) => (['argentina', 'latam', 'global'].includes(re) ? true : re === 'unknown' ? null : false);
// Derived fields are filled in when a label file only has the base ones (first-pass files).
const ref = readJsonl(labelsPath).map((l) => ({
  ...l,
  eligible_from_argentina: l.eligible_from_argentina ?? eligibleFromArgentinaLabel(l.remote_eligibility),
  office_in_argentina: l.office_in_argentina ?? (l.office_countries ? l.office_countries.includes('AR') : null),
}));
const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const keys = ref.map((l) => `'${l.key.replace(/'/g, "''")}'`).join(',');
const db = JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', env.POSTGRES_USER, '-d', env.JOBRADAR_DB || 'jobradar', '-tA', '-c',
  `SELECT json_agg(json_build_object('key', source || '/' || source_job_id, 'source', source, 'title', title, 'description', description, 'raw', raw_payload))
   FROM jobs WHERE source || '/' || source_job_id IN (${keys})`], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim());
const jobs = new Map(db.map((j) => [j.key, j]));

const eligibleFromArgentina = (re) => (['argentina', 'latam', 'global'].includes(re) ? true : re === 'unknown' ? null : false);
const family = (key) => key.split(/[:/]/)[0];
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)} %` : '–');

const results = ref.map((label) => {
  const j = jobs.get(label.key);
  const r = eligibilityFromSource(j.source, j.raw, { title: j.title, description: j.description });
  return { label, r };
});
const decidedRows = results.filter((x) => x.r.decided);

const lines = [];
const say = (s = '') => lines.push(s);
say(`# Elegibilidad por reglas — ${new Date().toISOString().slice(0, 10)}`);
say();
say(`Reglas de \`lib/eligibility.mjs\` sobre los campos estructurados de \`raw_payload\`, contra \`${path.relative(root, labelsPath).split(path.sep).join('/')}\` (${ref.length} avisos).`);
say();
say('## Solo reglas');
say();
say('| Familia | Avisos | Decididos | `remote_eligibility` correcta | Abierto a Argentina correcto | Abiertos por error | Abiertos no detectados |');
say('|---|---|---|---|---|---|---|');
const fams = [...new Set(results.map((x) => family(x.label.key)))].sort();
const row = (name, list) => {
  const dec = list.filter((x) => x.r.decided);
  const reOk = dec.filter((x) => x.r.remote_eligibility === x.label.remote_eligibility).length;
  const arOk = dec.filter((x) => x.r.eligible_from_argentina === x.label.eligible_from_argentina).length;
  const falseOpen = dec.filter((x) => x.r.eligible_from_argentina === true && x.label.eligible_from_argentina === false).length;
  const missed = dec.filter((x) => x.r.eligible_from_argentina !== true && x.label.eligible_from_argentina === true).length;
  say(`| ${name} | ${list.length} | ${dec.length} | ${pct(reOk, dec.length)} | ${pct(arOk, dec.length)} | ${falseOpen} | ${missed} |`);
};
for (const f of fams) row(f, results.filter((x) => family(x.label.key) === f));
row('**Total**', results);
say();

const officeRows = decidedRows.filter((x) => x.label.office_countries && x.r.office_countries);
const officeOk = officeRows.filter((x) => x.r.office_countries.includes('AR') === x.label.office_in_argentina).length;
say(`Oficina en Argentina (híbridos o presenciales decididos): ${officeOk} de ${officeRows.length}.`);
say();
say('Diferencias de `remote_eligibility` en los decididos (etiqueta → regla):');
for (const x of decidedRows.filter((y) => y.r.remote_eligibility !== y.label.remote_eligibility)) {
  say(`- \`${x.label.key}\`: ${x.label.remote_eligibility} → ${x.r.remote_eligibility} (${x.r.basis})${x.r.eligible_from_argentina === x.label.eligible_from_argentina ? '; abierto a Argentina coincide' : ''}`);
}
say();
say('Sin decidir (quedan para el modelo):');
for (const x of results.filter((y) => !y.r.decided)) say(`- \`${x.label.key}\`: ${x.r.basis} (etiqueta: ${x.label.remote_eligibility})`);
say();

for (const runPath of runs) {
  const model = new Map(readJsonl(path.resolve(root, runPath)).filter((r) => r.variant === 'full' && r.extraction)
    .map((r) => [`${r.source}/${r.source_job_id}`, r.extraction]));
  const both = results.filter((x) => model.has(x.label.key));
  const combined = both.map((x) => {
    const e = x.r.decided ? x.r : { remote_eligibility: model.get(x.label.key).remote_eligibility };
    return { label: x.label, re: e.remote_eligibility, ar: eligibleFromArgentina(e.remote_eligibility), viaRules: x.r.decided };
  });
  const onlyModel = both.map((x) => ({ label: x.label, re: model.get(x.label.key).remote_eligibility }));
  const score = (list, get) => ({
    re: list.filter((x) => get(x).re === x.label.remote_eligibility).length,
    ar: list.filter((x) => eligibleFromArgentina(get(x).re) === x.label.eligible_from_argentina).length,
    falseOpen: list.filter((x) => eligibleFromArgentina(get(x).re) === true && x.label.eligible_from_argentina === false).length,
    missed: list.filter((x) => eligibleFromArgentina(get(x).re) !== true && x.label.eligible_from_argentina === true).length,
  });
  const m = score(onlyModel, (x) => x);
  const c = score(combined, (x) => x);
  say(`## Reglas + modelo: \`${path.basename(runPath, '.jsonl')}\``);
  say();
  say(`${both.length} avisos con salida del modelo; las reglas deciden ${combined.filter((x) => x.viaRules).length} y el modelo el resto.`);
  say();
  say('| | Solo modelo | Reglas + modelo |');
  say('|---|---|---|');
  say(`| \`remote_eligibility\` correcta | ${pct(m.re, both.length)} | ${pct(c.re, both.length)} |`);
  say(`| Abierto a Argentina correcto | ${pct(m.ar, both.length)} | ${pct(c.ar, both.length)} |`);
  say(`| Abiertos a Argentina por error | ${m.falseOpen} | ${c.falseOpen} |`);
  say(`| Abiertos a Argentina no detectados | ${m.missed} | ${c.missed} |`);
  say();
}

const text = lines.join('\n') + '\n';
if (out) { fs.writeFileSync(path.resolve(root, out), text); console.log(`Wrote ${out}`); }
process.stdout.write(text);
