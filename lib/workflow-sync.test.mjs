// The extraction workflow carries a copy of lib/ (n8n's Code node cannot import modules). This test fails when the
// committed JSON is not what scripts/build-extract-workflow.mjs builds from the current lib/, schema and prompt,
// and checks that the bundled rules run outside n8n.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { buildWorkflow, bundleRules, serialize, WORKFLOW_FILE } from '../scripts/build-extract-workflow.mjs';
import { buildDailyWorkflow, buildDeliveryWorkflow, DAILY_FILE, DELIVER_FILE } from '../scripts/build-delivery-workflows.mjs';

test('workflows/extract-new-jobs.json is up to date with lib/ and the prompt', () => {
  const committed = fs.readFileSync(WORKFLOW_FILE, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(committed, serialize(buildWorkflow()), 'Run: node scripts/build-extract-workflow.mjs');
});

test('the delivery and daily workflows are up to date with their build script', () => {
  const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read(DELIVER_FILE), serialize(buildDeliveryWorkflow()), 'Run: node scripts/build-delivery-workflows.mjs');
  assert.equal(read(DAILY_FILE), serialize(buildDailyWorkflow()), 'Run: node scripts/build-delivery-workflows.mjs');
});

test('the bundled rules evaluate and expose the pipeline functions', () => {
  const RULES = new Function(`${bundleRules()}\nreturn RULES;`)();
  for (const f of ['eligibilityFromSource', 'prescreen', 'finalizeExtraction', 'scorePosting']) assert.equal(typeof RULES[f], 'function', f);
  const e = RULES.eligibilityFromSource('lever:x', { workplaceType: 'remote', country: 'AR' });
  assert.equal(e.remote_eligibility, 'argentina');
});
