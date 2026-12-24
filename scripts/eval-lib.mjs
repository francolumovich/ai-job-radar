// Shared by the evaluation scripts: reads runs, labels and postings, and turns a label or a model answer into fields and a decision.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eligibilityFromSource } from '../lib/eligibility.mjs';
import { scorePosting } from '../lib/scoring.mjs';
import { loadEnv } from './extraction-client.mjs';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const readJsonl = (p) => fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
export const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)} %` : '–');
export const keyOf = (r) => `${r.source}/${r.source_job_id}`;

export function queryJson(sql) {
  const env = loadEnv();
  const out = execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', env.POSTGRES_USER, '-d', env.JOBRADAR_DB || 'jobradar', '-tA', '-c', sql],
    { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim();
  return JSON.parse(out || 'null');
}
export const sqlList = (keys) => [...keys].map((k) => `'${k.replace(/'/g, "''")}'`).join(',');

/** Postings of the database by key (source/source_job_id). */
export const loadJobs = (keys) => new Map((queryJson(`SELECT json_agg(json_build_object('key', source || '/' || source_job_id, 'source', source, 'title', title,
  'description', description, 'raw', raw_payload, 'location', location_raw)) FROM jobs WHERE source || '/' || source_job_id IN (${sqlList(keys)})`) ?? []).map((j) => [j.key, j]));

/** What the pipeline decides with these final fields. */
export const pipelineScore = (job, final, criteria) => scorePosting({ eligibility: eligibilityFromSource(job.source, job.raw, job), extraction: final,
  location: job.location, title: job.title, description: job.description }, criteria);

/** What the rubric decides with the labels. The stack is not labeled, so it comes from the model's final fields. */
export function rubricScore(job, label, stack, criteria) {
  const eligibility = { decided: label.remote_eligibility !== 'unknown', modality: label.modality, remote_eligibility: label.remote_eligibility,
    eligible_from_argentina: label.eligible_from_argentina, confidence: 'high' };
  return scorePosting({ eligibility, location: label.office_cities?.length ? label.office_cities.join(', ') : job.location, title: job.title, description: job.description,
    role: label.is_dev_role === undefined ? undefined : label.is_dev_role ? 'dev' : 'not_dev', extraction: {
      seniority: label.seniority, years_required: label.years_required, stack,
      ai_component: label.ai_component, ai_tools_required: label.ai_tools_required ?? false } }, criteria);
}
