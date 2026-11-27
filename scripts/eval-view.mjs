// Stage 3/E5: builds the evaluation set and a reading view of its postings for labeling.
// Usage (stack running):
//   node scripts/eval-view.mjs [--set evals/eval-set.v1.json] [--per-family 20] [--seed benchmark-v1] [--exclude evals/eval-set.v1.json] [--full]
// If the set file does not exist it is created: the first N postings per source family by
// md5(source/source_job_id/benchmark-v1), the same order as the benchmark sample, so that most
// benchmark postings stay in the set. Only postings that still carry raw_payload are eligible.
// The view (posting text included) goes to data/eval/, which Git ignores. Without --full the view
// keeps the opening of the description and the lines that matter for each label.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'true' : all[i + 1]]);
  return acc;
}, []));
const setPath = path.resolve(root, args.set ?? 'evals/eval-set.v1.json');
const PER_FAMILY = Number(args['per-family'] ?? 20);
const FULL = args.full === 'true';
const SEED = String(args.seed ?? 'benchmark-v1').replace(/[^A-Za-z0-9_-]/g, '');
// Postings already in another set (for example v1) are left out, so a held-out set never overlaps it.
const EXCLUDE = args.exclude ? JSON.parse(fs.readFileSync(path.resolve(root, args.exclude), 'utf8')).jobs : [];

const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const psqlJson = (sql) => {
  const out = execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', env.POSTGRES_USER,
    '-d', env.JOBRADAR_DB || 'jobradar', '-tA', '-c', sql], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return JSON.parse(out.trim() || 'null');
};
const sqlKeys = (list) => list.map((j) => `('${j.source.replace(/'/g, "''")}','${j.source_job_id.replace(/'/g, "''")}')`).join(',');

if (!fs.existsSync(setPath)) {
  const jobs = psqlJson(`
    WITH ranked AS (
      SELECT source, source_job_id, split_part(source, ':', 1) AS family,
             row_number() OVER (PARTITION BY split_part(source, ':', 1)
                                ORDER BY md5(source || '/' || source_job_id || '/${SEED}')) AS rn
      FROM jobs WHERE raw_payload IS NOT NULL${EXCLUDE.length ? ` AND (source, source_job_id) NOT IN (${sqlKeys(EXCLUDE)})` : ''})
    SELECT json_agg(json_build_object('source', source, 'source_job_id', source_job_id) ORDER BY family, rn)
    FROM ranked WHERE rn <= ${PER_FAMILY}`);
  fs.writeFileSync(setPath, JSON.stringify({
    created: new Date().toISOString(),
    rule: `first ${PER_FAMILY} per source family by md5(source/source_job_id/${SEED}), postings with raw_payload only${args.exclude ? `, excluding ${args.exclude}` : ''}`,
    jobs,
  }, null, 2) + '\n');
  console.log(`Created ${path.relative(root, setPath)} with ${jobs.length} postings.`);
}
const set = JSON.parse(fs.readFileSync(setPath, 'utf8')).jobs;

const rows = psqlJson(`SELECT json_agg(json_build_object('source', source, 'source_job_id', source_job_id, 'title', title,
  'company', company, 'url', url, 'location_raw', location_raw, 'salary_raw', salary_raw, 'description', description,
  'raw', raw_payload)) FROM jobs WHERE (source, source_job_id) IN (${sqlKeys(set)})`) ?? [];
const byKey = new Map(rows.map((r) => [`${r.source}/${r.source_job_id}`, r]));

// Structured location fields each source exposes in its original record.
const structured = (r) => {
  const x = r.raw ?? {};
  const family = r.source.split(':')[0];
  if (family === 'weworkremotely') return { region: x.region, country: x.country, state: x.state, type: x.type };
  if (family === 'getonboard') {
    const a = x.attributes ?? {};
    return { remote_modality: a.remote_modality, countries: a.countries, seniority_id: a.seniority?.data?.id,
      remote_zone: a.remote_zone, location_cities: a.location_cities?.data?.map?.((c) => c.id) };
  }
  if (family === 'lever') return { workplaceType: x.workplaceType, country: x.country,
    location: x.categories?.location, allLocations: x.categories?.allLocations };
  if (family === 'ashby') return { workplaceType: x.workplaceType, isRemote: x.isRemote, location: x.location,
    secondary: x.secondaryLocations?.map((s) => s.location), country: x.address?.postalAddress?.addressCountry };
  if (family === 'greenhouse') return { location: x.location?.name, offices: x.offices?.map((o) => o.name),
    metadata: x.metadata?.filter((m) => m.value != null).map((m) => `${m.name}: ${m.value}`) };
  return {};
};

const KEY_LINES = /remot|hybrid|h[íi]brid|on-?site|presencial|office|oficina|reloc|based in|located|resid|time ?zone|zona horaria|[A-Z]{2,4}[+-]\d|country|countries|pa[íi]s|latam|latin|am[ée]rica|argentin|anywhere|worldwide|global|\bus\b|u\.s\.|united states|canada|europe|emea|apac|\byears?\b|\ba[ñn]os\b|experienc|junior|\bjr\b|semi|ssr|\bmid\b|intermediate|senior|\bsr\b|staff|principal|lead|head of|\bai\b|\bia\b|artificial|machine learning|\bml\b|llm|gpt|openai|anthropic|claude|gemini|rag\b|agent|langchain|embedding|vector|nlp|model/i;
const view = (r) => {
  const d = String(r.description ?? '');
  let body;
  if (FULL) body = d;
  else {
    const lines = d.split('\n').map((l) => l.trim()).filter(Boolean);
    const opening = d.slice(0, 500);
    const picked = lines.filter((l) => KEY_LINES.test(l)).map((l) => (l.length > 300 ? `${l.slice(0, 300)}…` : l));
    body = `${opening}${d.length > 500 ? '…' : ''}\n\n[matching lines]\n${[...new Set(picked)].join('\n')}`;
  }
  return [`## ${r.source}/${r.source_job_id}`, `Title: ${r.title}`, `Company: ${r.company ?? ''}`,
    `Location (normalized): ${r.location_raw ?? ''}`, `Structured: ${JSON.stringify(structured(r))}`,
    `Salary: ${r.salary_raw ?? ''}`, `Description length: ${d.length}`, '', body, ''].join('\n');
};

const missing = set.filter((j) => !byKey.has(`${j.source}/${j.source_job_id}`));
const outDir = path.join(root, 'data', 'eval');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${path.basename(setPath, '.json')}${FULL ? '-full' : ''}.md`);
fs.writeFileSync(out, set.map((j) => byKey.get(`${j.source}/${j.source_job_id}`)).filter(Boolean).map(view).join('\n'));
console.log(`Wrote ${path.relative(root, out)} (${set.length - missing.length} postings${missing.length ? `, ${missing.length} missing from the database` : ''}).`);
