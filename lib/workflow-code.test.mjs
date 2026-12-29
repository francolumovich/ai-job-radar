// Runs the code of the generated n8n Code nodes outside n8n, with stubs for $input and $('Node'), to check the
// behavior that the sync test cannot see: where the rules send each posting, and that every run sends an email.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildWorkflow } from '../scripts/build-extract-workflow.mjs';
import { buildDeliveryWorkflow } from '../scripts/build-delivery-workflows.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const criteria = JSON.parse(fs.readFileSync(path.join(root, 'config', 'criteria.example.json'), 'utf8'));

/** Runs a Code node ("run once for all items") with the given input items and the json of the nodes it reads. */
function runNode(workflow, name, items, nodes = {}, env = {}) {
  const node = workflow.nodes.find((n) => n.name === name);
  assert.ok(node, `node ${name}`);
  const $ = (other) => {
    assert.ok(other in nodes, `stub for $('${other}')`);
    return { first: () => ({ json: nodes[other] }), itemMatching: (i) => ({ json: nodes[other][i] }) };
  };
  const $input = { all: () => items.map((json) => ({ json })), first: () => ({ json: items[0] }) };
  return new Function('$', '$input', '$env', node.parameters.jsCode)($, $input, env);
}

const outputs = (workflow, from) => workflow.connections[from].main.map((out) => out.map((c) => c.node));

test('extraction: the rules run once in Screen and an IF sends each posting one way', () => {
  const wf = buildWorkflow();
  assert.deepEqual(outputs(wf, 'Pending jobs'), [['Screen']]);
  assert.deepEqual(outputs(wf, 'Screen'), [['Discarded by the rules?']]);
  assert.deepEqual(outputs(wf, 'Discarded by the rules?'), [['Prescreened'], ['Prepare']]);

  const stubs = { Settings: { provider: 'ollama', model: 'qwen3:4b', local_model: 'qwen3:4b', pipeline_version: 'test', num_ctx: 8192 }, 'Parse criteria': { data: criteria } };
  const job = (id, title) => ({ source: 'lever:acme', source_job_id: id, content_hash: `h${id}`, title, company: 'Acme',
    location_raw: 'Remote - Argentina', description: 'Backend work with Node.js.', raw_payload: { workplaceType: 'remote', country: 'AR' } });
  const screened = runNode(wf, 'Screen', [job('1', 'Junior Backend Developer'), job('2', 'Principal Engineer')], stubs).map((i) => i.json);
  assert.equal(screened.length, 2, 'Screen keeps every posting; the IF node splits them');
  for (const s of screened) assert.equal(s.discard, s.reason !== null);
  const [kept, discarded] = screened;
  assert.equal(kept.discard, false, `kept: ${kept.reason}`);
  assert.equal(discarded.discard, true);

  const [{ json: { rows } }] = runNode(wf, 'Prescreened', [discarded]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].model, 'rules');
  assert.equal(rows[0].discard_reason, discarded.reason);

  const prepared = runNode(wf, 'Prepare', [kept], stubs);
  assert.equal(prepared.length, 1);
  assert.equal(prepared[0].json.ollama_body.model, 'qwen3:4b');
  assert.match(prepared[0].json.ollama_body.messages[1].content, /Junior Backend Developer/);
  assert.equal(prepared[0].json.claude_body, null, 'the hosted model is off unless it is configured');
});

test('extraction: EXTRACTION_PROVIDER turns the hosted model on; the local one is the default', () => {
  const wf = buildWorkflow();
  const settings = (env) => runNode(wf, 'Settings', [{}], {}, env)[0].json;
  assert.deepEqual([settings({}).provider, settings({}).model], ['ollama', 'qwen3:4b']);
  const hosted = settings({ EXTRACTION_PROVIDER: 'anthropic' });
  assert.deepEqual([hosted.provider, hosted.model, hosted.local_model], ['anthropic', 'claude-haiku-5-5', 'qwen3:4b']);
  assert.deepEqual(outputs(wf, 'Hosted model?'), [['Claude'], ['Ollama']]);
  assert.deepEqual(outputs(wf, 'Claude answered?'), [['Finish'], ['Ollama']]);
});

test('extraction: a posting that Claude does not answer goes to the local model, with the reason in the row', () => {
  const wf = buildWorkflow();
  const settings = { provider: 'anthropic', model: 'claude-haiku-5-5', local_model: 'qwen3:4b', pipeline_version: 'test', num_ctx: 8192 };
  const stubs = { Settings: settings, 'Parse criteria': { data: criteria } };
  const job = { source: 'lever:acme', source_job_id: '1', content_hash: 'h', title: 'Backend Developer', company: 'Acme',
    location_raw: 'Remote - Argentina', description: 'You build LLM agents with Node.js.', raw_payload: { workplaceType: 'remote', country: 'AR' } };
  const screened = runNode(wf, 'Screen', [1, 2, 3, 4].map((n) => ({ ...job, source_job_id: String(n) })), stubs).map((i) => i.json);
  const prepared = runNode(wf, 'Prepare', screened, stubs).map((i) => i.json);
  assert.equal(prepared[0].claude_body.model, 'claude-haiku-5-5');
  assert.equal(prepared[0].claude_body.messages.length, 1);

  const answer = { seniority_evidence: null, seniority: 'unknown', years_required: null, stack: ['Node.js'], role_area: 'software_development',
    ai_evidence: 'build LLM agents', ai_relation: 'builds_ai', ai_tools_evidence: null, ai_tools_required: false, salary: null, summary_es: 'Backend.' };
  const usage = { input_tokens: 100, cache_read_input_tokens: 2000, output_tokens: 200 };
  const read = runNode(wf, 'Read Claude', [
    { stop_reason: 'end_turn', usage, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(answer) }] },
    { error: { message: 'Your credit balance is too low' } },
    { stop_reason: 'refusal', usage, content: [] },
    { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: '{"seniority":"boss"}' }] },
  ], { Prepare: prepared });
  assert.deepEqual(read.map((i) => i.json.result.valid), [true, false, false, false]);
  assert.deepEqual(read.map((i) => i.pairedItem.item), [0, 1, 2, 3]);
  assert.equal(read[0].json.result.prompt_tokens, 2100);

  const local = runNode(wf, 'Read Ollama', [{ message: { content: JSON.stringify(answer) } }, { error: { message: 'connect ECONNREFUSED' } }],
    { Settings: settings, 'Read Claude': [read[1].json, read[2].json] });
  const [{ json: { rows } }] = runNode(wf, 'Finish', [read[0].json, ...local.map((i) => i.json)], stubs);
  assert.deepEqual(rows.map((r) => [r.provider, r.model, r.valid]),
    [['anthropic', 'claude-haiku-5-5', true], ['ollama', 'qwen3:4b', true], ['ollama', 'qwen3:4b', false]]);
  assert.match(rows[1].errors[0], /^anthropic: call failed: Your credit balance/);
  assert.equal(rows[2].decision, 'error', 'both models failed: the next run tries again');
  assert.equal(rows[0].decision, rows[1].decision);
});

const stats = { source_runs: 12, source_errors: '', fetched: 1300, inserted: 50, changed: 7, by_rules: 55, by_model: 2, model_errors: 0 };
const deliverStubs = (runStats) => ({ 'Sheet links': { links: [] }, 'Run stats': runStats });

test('delivery: a day with nothing new still sends a short email with the run stats', () => {
  const wf = buildDeliveryWorkflow();
  assert.deepEqual(outputs(wf, 'Sheet links'), [['Run stats']]);
  assert.deepEqual(outputs(wf, 'Run stats'), [['New to deliver']]);
  assert.equal(wf.nodes.find((n) => n.name === 'New to deliver').alwaysOutputData, true);

  // An empty query result reaches the next node as one empty item.
  const [{ json: b }] = runNode(wf, 'Build delivery', [{}], deliverStubs(stats));
  assert.equal(b.rows.length, 0);
  assert.equal(b.email.count, 0);
  assert.match(b.email.subject, /^Radar: no hay avisos nuevos \(\d{4}-\d{2}-\d{2}\)$/);
  assert.match(b.email.html, /1300 avisos leídos de 12 fuentes \(50 nuevos, 7 editados\); 55 descartados por reglas y 2 procesados por el modelo\./);

  const email = runNode(wf, 'Email content', [], { 'Build delivery': b });
  assert.equal(email.length, 1, 'the email goes out');
  assert.deepEqual(runNode(wf, 'Email deliveries', [], { 'Build delivery': b }), [], 'nothing to record');
  assert.deepEqual(runNode(wf, 'Sheet rows', [], { 'Build delivery': b }), [], 'nothing for the sheet');
});

test('delivery: the email says when there was no ingestion or a source failed', () => {
  const wf = buildDeliveryWorkflow();
  const none = runNode(wf, 'Build delivery', [{}], deliverStubs({ ...stats, source_runs: 0 }))[0].json;
  assert.match(none.email.html, /Hoy no hubo ingesta/);
  const failed = runNode(wf, 'Build delivery', [{}], deliverStubs({ ...stats, source_errors: 'getonboard', model_errors: 1 }))[0].json;
  assert.match(failed.email.html, /Fuentes con error: getonboard\./);
  assert.match(failed.email.html, /1 con error/);
  assert.doesNotMatch(failed.email.html, /Claude no respondió/);
  const standIn = runNode(wf, 'Build delivery', [{}], deliverStubs({ ...stats, stand_ins: 2 }))[0].json;
  assert.match(standIn.email.html, /Claude no respondió en 2 y los leyó el modelo local/);
});

test('delivery: new postings go to the sheet and the email, with the stats at the end', () => {
  const wf = buildDeliveryWorkflow();
  const posting = { source: 'lever:acme', source_job_id: '1', company: 'Acme', title: 'AI Engineer', url: 'https://jobs.example/1',
    decision: 'apply', score: 8, score_breakdown: { ai: 3, stack: 2, years: 1, remote: 1, salary: 1 }, summary_es: 'Resumen',
    modality: 'remote', remote_eligibility: 'argentina', years_required: 2 };
  const [{ json: b }] = runNode(wf, 'Build delivery', [posting], deliverStubs(stats));
  assert.equal(b.rows.length, 1);
  assert.equal(b.email.count, 1);
  assert.match(b.email.subject, /^Radar: 1 para postular, 0 para revisar/);
  assert.match(b.email.html, /Acme — AI Engineer[\s\S]*avisos leídos/);
});
