// Builds the reference labels of an evaluation set from its parts:
//   - the first-pass labels (one JSON line per posting),
//   - the office locations of hybrid and onsite postings,
//   - whether the posting asks to use AI tools (ai_tools_required),
//   - the human review (corrections and comments).
// Usage: node scripts/eval-merge-labels.mjs [--set v1]
// Output: evals/labels/eval-set.<set>.reference.jsonl. A correction listed in "not_applied" is kept in the review
// record with the reason, but not applied to the label.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--set');
const set = i >= 0 ? process.argv[i + 1] : 'v1';
const dir = path.join(root, 'evals', 'labels');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

const first = fs.readFileSync(path.join(dir, `eval-set.${set}.claude-opus-5-5.jsonl`), 'utf8')
  .split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
const offices = readJson(`eval-set.${set}.office-locations.claude-opus-5-5.json`).rows;
const aiTools = readJson(`eval-set.${set}.ai-tools.claude-opus-5-5.json`).rows;
const review = new Map(readJson(`eval-set.${set}.review-franco.json`).rows.map((r) => [r.key, r]));
const EDITABLE = ['modality', 'remote_eligibility', 'seniority', 'years_required', 'ai_component', 'is_dev_role'];

const eligibleFromArgentina = (re) => (['argentina', 'latam', 'global'].includes(re) ? true : re === 'unknown' ? null : false);
const out = first.map((l) => {
  const r = review.get(l.key);
  const row = { ...l };
  const changes = [];
  if (r) {
    for (const f of EDITABLE) {
      if (r.not_applied && f in r.not_applied) continue;
      if (f in r && r[f] !== l[f]) { changes.push({ field: f, from: l[f], to: r[f] }); row[f] = r[f]; }
    }
  }
  row.eligible_from_argentina = eligibleFromArgentina(row.remote_eligibility);
  const office = offices[l.key];
  if ((row.modality === 'hybrid' || row.modality === 'onsite') && !office) throw new Error(`No office location for ${l.key}`);
  row.office_countries = office ? office.countries : null;
  row.office_cities = office ? office.cities : null;
  row.office_in_argentina = office ? office.countries.includes('AR') : null;
  row.ai_tools_required = Boolean(aiTools[l.key]);
  row.ai_tools_scope = aiTools[l.key]?.scope ?? null;
  row.review = r
    ? { reviewer: 'franco', reviewed: r.reviewed, changes, comment: r.comment ?? null, not_applied: r.not_applied ?? null }
    : { reviewer: null, reviewed: false, changes: [], comment: null, not_applied: null };
  return row;
});

const file = path.join(dir, `eval-set.${set}.reference.jsonl`);
fs.writeFileSync(file, out.map((o) => JSON.stringify(o)).join('\n') + '\n');

const reviewed = out.filter((o) => o.review.reviewed);
const changedRows = reviewed.filter((o) => o.review.changes.length);
const fieldsChanged = reviewed.reduce((n, o) => n + o.review.changes.length, 0);
const byConf = (c) => reviewed.filter((o) => o.confidence === c);
console.log(`Wrote ${path.relative(root, file)}: ${out.length} postings.`);
console.log(`Reviewed: ${reviewed.length} (low ${byConf('low').length}, high ${byConf('high').length}).`);
console.log(`Rows changed: ${changedRows.length} (low ${changedRows.filter((o) => o.confidence === 'low').length}, high ${changedRows.filter((o) => o.confidence === 'high').length}); fields changed ${fieldsChanged} of ${reviewed.length * EDITABLE.length}.`);
console.log(`Corrections not applied: ${out.filter((o) => o.review.not_applied).map((o) => o.key).join(', ') || 'none'}.`);
const tools = out.filter((o) => o.ai_tools_required);
console.log(`AI tools required: ${tools.length} (role ${tools.filter((o) => o.ai_tools_scope === 'role').length}, company-wide only ${tools.filter((o) => o.ai_tools_scope === 'company').length}); dev roles ${tools.filter((o) => o.is_dev_role).length} of ${out.filter((o) => o.is_dev_role).length}.`);
console.log(`Office in Argentina: ${out.filter((o) => o.office_in_argentina).length} of ${out.filter((o) => o.office_countries).length} hybrid/onsite.`);
