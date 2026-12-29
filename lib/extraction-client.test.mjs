// The hosted provider without calling it: how a response becomes a row, what counts as a failure, and what a call costs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anthropicCost, loadPrompt, modelCaller, readAnthropicResponse } from '../scripts/extraction-client.mjs';

const model = 'claude-haiku-5-5';
const { schema } = loadPrompt('v3');
const answer = { seniority_evidence: null, seniority: 'unknown', years_required: 3, stack: ['Java'], ai_evidence: null, ai_component: false,
  ai_tools_evidence: null, ai_tools_required: false, salary: null, summary_es: 'Desarrollo backend.' };
const usage = { input_tokens: 1000, cache_creation_input_tokens: 0, cache_read_input_tokens: 2000, output_tokens: 300 };
const read = (over) => readAnthropicResponse({ stop_reason: 'end_turn', usage, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(answer) }], ...over }, { model, schema, wallMs: 1500 });

test('reads the answer after a thinking block and adds up the three input counters', () => {
  const r = read();
  assert.ok(r.valid);
  assert.deepEqual(r.extraction, answer);
  assert.equal(r.prompt_tokens, 3000);
  assert.equal(r.total_s, 1.5);
});

test('cost uses a different price for new, cached and output tokens', () => {
  assert.ok(Math.abs(anthropicCost(usage, model) - (1000 * 0.10 + 2000 * 0.01 + 300 * 0.50) / 1e6) < 1e-12);
  assert.throws(() => anthropicCost(usage, 'other-model'), /no price/);
  assert.throws(() => anthropicCost({ input_tokens: 100_001, output_tokens: 1 }, model), /100,000/);
});

test('a refusal, a cut answer and a wrong value are invalid, and still have a cost', () => {
  const refused = read({ stop_reason: 'refusal', stop_details: { category: 'cyber' }, content: [] });
  assert.deepEqual([refused.valid, refused.extraction, refused.errors], [false, null, ['stopped by refusal (cyber)']]);
  assert.equal(read({ stop_reason: 'max_tokens' }).valid, false);
  assert.equal(read({ content: [{ type: 'text', text: JSON.stringify({ ...answer, seniority: 'expert' }) }] }).valid, false);
  assert.ok(refused.cost_usd > 0);
});

test('a model without a price is rejected before any call', async () => {
  await assert.rejects(modelCaller({ provider: 'anthropic', model: 'other-model', schema }), /no price/);
  await assert.rejects(modelCaller({ provider: 'other', model, schema }), /provider must be/);
  await assert.rejects(modelCaller({ provider: 'anthropic', model, schema, maxUsd: NaN }), /spend limit/);
});

test('hostedSchema equals what the SDK sends (skipped when the SDK is not installed)', async (t) => {
  const { hostedSchema } = await import('../scripts/extraction-client.mjs');
  const { schema } = loadPrompt('v4');
  assert.equal(schema.properties.years_required.maximum, 30, 'the original schema keeps its limits');
  assert.equal(hostedSchema(schema).properties.years_required.maximum, undefined);
  let sdk;
  try { sdk = await import('@anthropic-ai/sdk/helpers/json-schema'); } catch { return t.skip('npm install not run'); }
  assert.deepEqual(hostedSchema(schema), sdk.jsonSchemaOutputFormat(schema).schema);
});
