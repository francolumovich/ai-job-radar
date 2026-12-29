// Shared by the evaluation scripts: builds the messages of a prompt version, calls the model and validates the answer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROMPTS = ['v1', 'v2', 'v3', 'v4'];

// USD per million tokens, from https://platform.claude.com/docs/en/about-claude/pricing. Check the page before a paid run.
// Claude Haiku 5.5 costs more when the prompt has over 100,000 tokens; no posting gets near that (see anthropicCost).
export const PRICES = {
  'claude-haiku-5-5': { input: 0.10, output: 0.50, cache_write: 0.125, cache_read: 0.01, checked: '2026-12-23' },
};

/** Values of the .env file. A key read here goes only to the API client: never print it. */
export const loadEnv = () => Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));

// v1: one user message with instructions, schema and posting. v2 and later: instructions and schema in a constant
// system message (its processing can be reused across postings) and the posting alone in the user message.
export function loadPrompt(version) {
  if (!PROMPTS.includes(version)) throw new Error(`prompt must be one of ${PROMPTS.join(', ')}`);
  const schemaFile = version === 'v1' ? 'extraction.schema.json' : `extraction.${version}.schema.json`;
  const schemaText = fs.readFileSync(path.join(root, 'schemas', schemaFile), 'utf8');
  const schema = JSON.parse(schemaText);
  const postingText = (job, description) =>
    `Title: ${job.title}\nCompany: ${job.company ?? ''}\nLocation: ${job.location_raw ?? ''}\n\n${description ?? ''}`;
  if (version === 'v1') {
    const template = fs.readFileSync(path.join(root, 'prompts', 'extraction.v1.md'), 'utf8');
    return { schema, buildMessages: (job, description) => [{ role: 'user', content: template.replace('{{SCHEMA}}', schemaText).replace('{{POSTING}}', postingText(job, description)) }] };
  }
  const system = fs.readFileSync(path.join(root, 'prompts', `extraction.${version}.system.md`), 'utf8').replace('{{SCHEMA}}', schemaText);
  return { schema, buildMessages: (job, description) => [
    { role: 'system', content: system },
    { role: 'user', content: `<posting>\n${postingText(job, description)}\n</posting>` },
  ] };
}

/** Errors of an answer against the schema; empty when it is valid. */
export function validate(data, schema) {
  const errors = [];
  for (const f of schema.required) if (!(f in data)) errors.push(`missing ${f}`);
  for (const k of Object.keys(data)) if (!(k in schema.properties)) errors.push(`unexpected ${k}`);
  for (const [f, def] of Object.entries(schema.properties)) {
    if (!(f in data)) continue;
    const v = data[f];
    const types = [].concat(def.type);
    const typeOk = types.some((t) => (t === 'null' && v === null) || (t === 'integer' && Number.isInteger(v))
      || (t === 'array' && Array.isArray(v)) || (t !== 'integer' && t !== 'array' && t !== 'null' && typeof v === t));
    if (!typeOk) errors.push(`${f} has type ${v === null ? 'null' : typeof v}`);
    if (def.enum && !def.enum.includes(v)) errors.push(`${f}=${v} not allowed`);
  }
  return errors;
}

/** Parses the text of an answer and checks it against the schema. */
function parseAnswer(text, schema) {
  try { const data = JSON.parse(text); return { data, errors: validate(data, schema) }; } catch (e) { return { data: null, errors: [`not JSON: ${e.message}`] }; }
}

export async function callOllama(messages, { model, schema, ctx = 8192, url = 'http://localhost:11434' }) {
  const t0 = performance.now();
  const res = await fetch(`${url}/api/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, stream: false, think: false, keep_alive: '15m', format: schema,
      options: { temperature: 0, num_ctx: ctx }, messages }),
  });
  const body = await res.json();
  const wallMs = performance.now() - t0;
  if (!res.ok || body.error) throw new Error(body.error || `HTTP ${res.status}`);
  const { data, errors } = parseAnswer(body.message.content, schema);
  return {
    wall_s: wallMs / 1000,
    total_s: body.total_duration / 1e9,
    load_s: (body.load_duration ?? 0) / 1e9,
    prompt_tokens: body.prompt_eval_count ?? null,
    prompt_s: (body.prompt_eval_duration ?? 0) / 1e9,
    output_tokens: body.eval_count ?? null,
    output_s: (body.eval_duration ?? 0) / 1e9,
    valid: errors.length === 0,
    errors,
    extraction: data,
  };
}

/**
 * The schema as the Anthropic API takes it, equal to what the SDK's jsonSchemaOutputFormat sends: the limits that structured
 * outputs do not support go into the field description. For the n8n workflow, which calls the API without the SDK.
 */
export function hostedSchema(schema) {
  const { $schema: _dialect, ...top } = schema;
  const field = ({ minimum, maximum, maxItems, ...def }) => {
    const limits = Object.entries({ minimum, maximum, maxItems }).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v}`);
    if (def.enum) delete def.type;
    return limits.length ? { ...def, description: `${def.description}\n\n{${limits.join(', ')}}` } : def;
  };
  return { ...top, properties: Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, field(v)])) };
}

/** Cost in USD of one call. The three input counters are separate: input_tokens leaves out what was written to or read from the cache. */
export function anthropicCost(usage, model) {
  const p = PRICES[model];
  if (!p) throw new Error(`no price for ${model}: add it to PRICES`);
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  if (usage.input_tokens + written + read > 100_000) throw new Error('prompt over 100,000 tokens: the price in PRICES does not apply');
  return (usage.input_tokens * p.input + written * p.cache_write + read * p.cache_read + usage.output_tokens * p.output) / 1e6;
}

/** The same row that callOllama returns, plus the cost. Thinking blocks come before the answer, so blocks are read by type. */
export function readAnthropicResponse(response, { model, schema, wallMs }) {
  const u = response.usage;
  const answer = response.stop_reason === 'end_turn'
    ? parseAnswer(response.content.filter((b) => b.type === 'text').map((b) => b.text).join(''), schema)
    : { data: null, errors: [`stopped by ${response.stop_reason}${response.stop_details?.category ? ` (${response.stop_details.category})` : ''}`] };
  return {
    wall_s: wallMs / 1000,
    total_s: wallMs / 1000,
    prompt_tokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    cache_read_tokens: u.cache_read_input_tokens ?? 0,
    output_tokens: u.output_tokens,
    cost_usd: anthropicCost(u, model),
    valid: answer.errors.length === 0,
    errors: answer.errors,
    extraction: answer.data,
  };
}

/**
 * Returns call(messages), which asks the chosen provider with the same messages, schema and validation.
 * anthropic: no temperature (the model does not accept it), so two runs can differ. maxUsd stops the run when the calls
 * made so far reach it; it is a second limit, besides the one set in the Anthropic Console.
 */
export async function modelCaller({ provider = 'ollama', model, schema, ctx, url, effort = 'low', maxUsd = 1 }) {
  if (provider === 'ollama') return (messages) => callOllama(messages, { model, schema, ctx, url });
  if (provider !== 'anthropic') throw new Error('provider must be ollama or anthropic');
  if (!PRICES[model]) throw new Error(`no price for ${model}: add it to PRICES`);
  if (!(maxUsd > 0)) throw new Error('the spend limit must be a number above 0');
  const apiKey = loadEnv().ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is missing in .env');
  // Loaded only here, so everything else works without npm install.
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const { jsonSchemaOutputFormat } = await import('@anthropic-ai/sdk/helpers/json-schema');
  // The address is fixed so that an ANTHROPIC_BASE_URL in the shell cannot send the key somewhere else.
  const client = new Anthropic({ apiKey, authToken: null, baseURL: 'https://api.anthropic.com' });
  const format = jsonSchemaOutputFormat(schema);
  let spent = 0;
  return async (messages) => {
    if (spent >= maxUsd) throw new Error(`stopped: this run already cost USD ${spent.toFixed(4)} (limit ${maxUsd})`);
    const system = messages.filter((m) => m.role === 'system').map((m) => ({ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }));
    const t0 = performance.now();
    const response = await client.messages.create({
      model, max_tokens: 8000, output_config: { effort, format },
      ...(system.length ? { system } : {}), messages: messages.filter((m) => m.role !== 'system'),
    });
    const row = readAnthropicResponse(response, { model, schema, wallMs: performance.now() - t0 });
    spent += row.cost_usd;
    return row;
  };
}
