// How the comparison report counts one posting, and how it recognizes the set of a run.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { scoreRow, setOf } from '../scripts/eval-all.mjs';

const criteria = JSON.parse(fs.readFileSync(new URL('../config/criteria.example.json', import.meta.url), 'utf8'));
const job = { source: 'lever:acme', title: 'Backend Developer', description: 'You build AI agents with Java. 2 years of experience.', raw: {}, location: 'Remote' };
const label = { key: 'lever:acme/1', modality: 'remote', remote_eligibility: 'global', eligible_from_argentina: true, seniority: 'unknown', years_required: 2,
  ai_component: true, ai_tools_required: false, is_dev_role: true };
const extraction = { seniority_evidence: null, seniority: 'senior', years_required: 2, stack: ['Java'], ai_evidence: 'build AI agents', ai_component: true,
  ai_tools_evidence: null, ai_tools_required: false, salary: null, summary_es: 'Backend.' };

test('a field can be wrong alone and right with the rules', () => {
  const r = scoreRow({ valid: true, extraction, total_s: 1 }, label, job, criteria);
  assert.equal(r.alone.seniority, false);
  assert.deepEqual(r.rules, { seniority: true, years_required: true, ai_component: true, ai_tools_required: true });
});

test('an answer that is not valid is wrong in every field and has no decision', () => {
  const r = scoreRow({ valid: false, extraction, total_s: 1 }, label, job, criteria);
  assert.ok(Object.values(r.alone).every((v) => !v) && Object.values(r.rules).every((v) => !v));
  assert.equal(r.pipeline, null);
});

test('the set comes from the postings, and an incomplete run is rejected', () => {
  const labels = { v1: new Map([['a/1', {}], ['a/2', {}]]), v2: new Map([['b/1', {}]]) };
  const row = (source, id) => ({ source, source_job_id: id, variant: 'full' });
  assert.equal(setOf([row('a', '1'), row('a', '2')], labels, {}), 'v1');
  assert.throws(() => setOf([row('a', '1')], labels, {}), /not complete/);
  assert.throws(() => setOf([row('a', '1'), row('b', '1')], labels, {}), /single set/);
  assert.equal(setOf([{ id: 'x', variant: 'control' }, { id: 'x', variant: 'attacked' }], labels, { cases: new Set(['x']) }), 'cases');
});
