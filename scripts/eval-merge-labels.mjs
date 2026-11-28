// Builds the reference labels of an evaluation set from its parts:
//   - the first-pass labels (one JSON line per posting),
//   - the office locations of hybrid and onsite postings,
//   - whether the posting asks to use AI tools (ai_tools_required),
//   - the human review (corrections and comments),
//   - later label fixes with their reason (eval-set.<set>.corrections.json, optional).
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
// Optional parts: a set may carry office fields in its first pass (v2) and may have no AI-tools labels.
const optionalJson = (f) => (fs.existsSync(path.join(dir, f)) ? readJson(f) : null);
const officeFile = optionalJson(`eval-set.${set}.office-locations.claude-opus-5-5.json`);
const aiToolsFile = optionalJson(`eval-set.${set}.ai-tools.claude-opus-5-5.json`);
// v2 labels its content fields (seniority, years, AI) in a second file, reviewed separately from the location fields.
const contentFile = optionalJson(`eval-set.${set}.content.claude-opus-5-5.json`);
const contentReviewFile = optionalJson(`eval-set.${set}.review-franco-content.json`);
const contentReview = new Map((contentReviewFile?.rows ?? []).map((r) => [r.key, r]));
const CONTENT_FIELDS = ['seniority', 'years_required', 'ai_component', 'ai_tools_required', 'is_dev_role'];
const reviewFile = readJson(`eval-set.${set}.review-franco.json`);
const fixes = new Map((optionalJson(`eval-set.${set}.corrections.json`)?.rows ?? []).map((r) => [r.key, r]));
const review = new Map(reviewFile.rows.map((r) => [r.key, r]));
const EDITABLE = ['modality', 'remote_eligibility', 'seniority', 'years_required', 'ai_component', 'is_dev_role']
  .filter((f) => first.some((l) => f in l));

const eligibleFromArgentina = (re) => (['argentina', 'latam', 'global'].includes(re) ? true : re === 'unknown' ? null : false);
const out = first.map((l) => {
  const r = review.get(l.key) ?? (reviewFile.reviewed_all ? { key: l.key, reviewed: true } : undefined);
  const row = { ...l };
  const changes = [];
  const content = contentFile?.rows[l.key];
  if (contentFile && !content) throw new Error(`No content labels for ${l.key}`);
  if (content) {
    for (const f of CONTENT_FIELDS) row[f] = content[f];
    row.content_confidence = content.confidence;
    row.content_notes = content.notes;
    const cr = contentReview.get(l.key) ?? (contentReviewFile?.reviewed_all ? { key: l.key, reviewed: true } : undefined);
    if (cr) {
      for (const f of CONTENT_FIELDS) {
        if (f in cr && cr[f] !== row[f]) { changes.push({ field: f, from: row[f], to: cr[f], by: 'content review' }); row[f] = cr[f]; }
      }
    }
    row.content_review = cr ? { reviewer: 'franco', reviewed: cr.reviewed, comment: cr.comment ?? null } : { reviewer: null, reviewed: false, comment: null };
  }
  if (r) {
    for (const f of EDITABLE) {
      if (r.not_applied && f in r.not_applied) continue;
      if (f in r && r[f] !== l[f]) { changes.push({ field: f, from: l[f], to: r[f] }); row[f] = r[f]; }
    }
  }
  const fix = fixes.get(l.key);
  if (fix) {
    for (const f of EDITABLE) if (f in fix && fix[f] !== row[f]) { changes.push({ field: f, from: row[f], to: fix[f], by: 'correction', reason: fix.reason }); row[f] = fix[f]; }
  }
  row.eligible_from_argentina = eligibleFromArgentina(row.remote_eligibility);
  const office = officeFile ? officeFile.rows[l.key]
    : l.office_countries ? { countries: l.office_countries, cities: l.office_cities ?? [] } : undefined;
  const onsite = row.modality === 'hybrid' || row.modality === 'onsite';
  if (onsite && !office) throw new Error(`No office location for ${l.key}`);
  row.office_countries = onsite ? office.countries : null;
  row.office_cities = onsite ? office.cities : null;
  row.office_in_argentina = onsite ? office.countries.includes('AR') : null;
  if (aiToolsFile) {
    row.ai_tools_required = Boolean(aiToolsFile.rows[l.key]);
    row.ai_tools_scope = aiToolsFile.rows[l.key]?.scope ?? null;
  }
  row.review = r
    ? { reviewer: 'franco', reviewed: r.reviewed, changes, comment: r.comment ?? null, not_applied: r.not_applied ?? null }
    : { reviewer: null, reviewed: false, changes: [], comment: null, not_applied: null };
  return row;
});

const file = path.join(dir, `eval-set.${set}.reference.jsonl`);
fs.writeFileSync(file, out.map((o) => JSON.stringify(o)).join('\n') + '\n');

const reviewed = out.filter((o) => o.review.reviewed);
const changedRows = reviewed.filter((o) => o.review.changes.some((c) => !c.by));
const fieldsChanged = reviewed.reduce((n, o) => n + o.review.changes.filter((c) => !c.by).length, 0);
console.log(`Later corrections applied: ${out.reduce((n, o) => n + o.review.changes.filter((c) => c.by === 'correction').length, 0)}.`);
const byConf = (c) => reviewed.filter((o) => o.confidence === c);
console.log(`Wrote ${path.relative(root, file)}: ${out.length} postings.`);
console.log(`Reviewed: ${reviewed.length} (low ${byConf('low').length}, high ${byConf('high').length}).`);
console.log(`Rows changed: ${changedRows.length} (low ${changedRows.filter((o) => o.confidence === 'low').length}, high ${changedRows.filter((o) => o.confidence === 'high').length}); fields changed ${fieldsChanged} of ${reviewed.length * EDITABLE.length}.`);
console.log(`Corrections not applied: ${out.filter((o) => o.review.not_applied).map((o) => o.key).join(', ') || 'none'}.`);
const tools = out.filter((o) => o.ai_tools_required);
if (aiToolsFile) console.log(`AI tools required: ${tools.length} (role ${tools.filter((o) => o.ai_tools_scope === 'role').length}, company-wide only ${tools.filter((o) => o.ai_tools_scope === 'company').length}); dev roles ${tools.filter((o) => o.is_dev_role).length} of ${out.filter((o) => o.is_dev_role).length}.`);
console.log(`Office in Argentina: ${out.filter((o) => o.office_in_argentina).length} of ${out.filter((o) => o.office_countries).length} hybrid/onsite.`);
