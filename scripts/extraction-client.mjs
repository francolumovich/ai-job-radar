// Shared by the evaluation scripts: builds the messages of a prompt version, calls the model and validates the answer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROMPTS = ['v1', 'v2', 'v3'];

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
  let data = null; let errors;
  try { data = JSON.parse(body.message.content); errors = validate(data, schema); } catch (e) { errors = [`not JSON: ${e.message}`]; }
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
