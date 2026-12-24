// Unit tests for the post-extraction rules. Synthetic jobs, not real postings. Run: node --test "lib/*.test.mjs"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evidenceInPosting, finalizeExtraction, levelFromText, readAnswer, seniorityFromSource } from './extraction-rules.mjs';

test('levelFromText: titles in English, Spanish and Portuguese', () => {
  const cases = {
    'Senior Software Engineer': 'senior', 'Sr. Sales Operations Analyst': 'senior', 'Desarrollador SAP ABAP Senior': 'senior',
    'Software Engineer Semi Senior': 'mid', 'Ssr Trainer Assistant': 'mid', 'Node.js Back-end Engineer (Semi Senior)': 'mid',
    'Senior Staff SRE': 'lead', 'Principal Database Engineer': 'lead', 'Head of Organic Growth': 'lead', 'BDR Team Lead': 'lead',
    'Sales Manager': 'lead', 'Manager, Tier 2 Support': 'lead', 'Sr. Manager, Support Engineering': 'lead',
    'Supervisor de Loja': 'lead', 'Partner Leader, Professional Services': 'lead',
    'Product Intern': 'junior', 'Practicas profesionales - Marketing Trainee': 'junior', 'Junior Developer': 'junior',
    'Senior Product Manager': 'senior', 'Senior Implementation Manager': 'senior',
    'Market Manager': null, 'Equity Administration Manager': null, 'Complaints Analyst III': null,
    'Associate Product Owner I': null, 'Full Stack Engineer': null, 'Account Executive': null,
  };
  for (const [title, level] of Object.entries(cases)) assert.equal(levelFromText(title), level, title);
});

test('seniorityFromSource: Get on Board ids only', () => {
  assert.equal(seniorityFromSource('getonboard', { attributes: { seniority: { data: { id: 3 } } } }), 'mid');
  assert.equal(seniorityFromSource('getonboard', { attributes: { seniority: { data: { id: 4 } } } }), 'senior');
  assert.equal(seniorityFromSource('getonboard', { attributes: { seniority: { data: { id: 5 } } } }), null);
  assert.equal(seniorityFromSource('lever:x', { seniority: 4 }), null);
});

test('evidenceInPosting ignores case, quotes and spacing, and rejects invented quotes', () => {
  const job = { title: 'Backend Engineer', description: 'We want an "Intermediate"  Backend Engineer.\nUse Claude Code daily.' };
  assert.equal(evidenceInPosting('intermediate backend engineer', job), true);
  assert.equal(evidenceInPosting('use claude code daily', job), true);
  assert.equal(evidenceInPosting('Senior engineer', job), false);
  assert.equal(evidenceInPosting(null, job), false);
});

test('finalizeExtraction: title, then source, then model evidence; invented levels are dropped', () => {
  const base = { seniority_evidence: null, seniority: 'unknown', ai_evidence: null, ai_component: false, ai_tools_evidence: null, ai_tools_required: false };
  const job = (title, description, source = 'lever:x', raw = {}) => ({ title, description, source, raw });

  assert.equal(finalizeExtraction({ ...base, seniority: 'mid' }, job('Senior Engineer', 'text')).seniority, 'senior');
  const gob = job('Desarrollador Full-Stack', 'texto', 'getonboard', { attributes: { seniority: { data: { id: 4 } } } });
  assert.equal(finalizeExtraction({ ...base, seniority: 'mid' }, gob).seniority, 'senior');
  const fromQuote = finalizeExtraction({ ...base, seniority_evidence: 'Intermediate Backend Engineer', seniority: 'mid' },
    job('Backend Engineer', 'As an Intermediate Backend Engineer you will build agents.'));
  assert.equal(fromQuote.seniority, 'mid');
  assert.equal(fromQuote.decided_by.seniority, 'model evidence');
  const invented = finalizeExtraction({ ...base, seniority_evidence: 'Complaints Analyst III', seniority: 'junior' },
    job('Complaints Analyst III', 'Handle complaints.'));
  assert.equal(invented.seniority, 'unknown');
  assert.equal(invented.decided_by.seniority, 'model level discarded');
  const adjective = finalizeExtraction({ ...base, seniority_evidence: 'Senior', seniority: 'senior' },
    job('Executive Recruiter', 'You will advise Senior leadership.'));
  assert.equal(adjective.seniority, 'unknown');
  const verb = finalizeExtraction({ ...base, seniority_evidence: 'Lead the codebase', seniority: 'lead' },
    job('AI Creative Engineer', 'Lead the codebase of our engine.'));
  assert.equal(verb.seniority, 'unknown');
  assert.equal(finalizeExtraction({ ...base, years_required: 0 }, job('Engineer', 'text')).years_required, null);
});

test('finalizeExtraction: a quote about using AI tools is not ai_component', () => {
  const job = { title: 'Engineer', description: 'We embrace AI as a core productivity multiplier. We build LLM agents for support.', source: 'x', raw: {} };
  const e = (ai_evidence) => ({ seniority: 'unknown', seniority_evidence: null, ai_evidence, ai_component: true, ai_tools_evidence: null, ai_tools_required: false });
  const tools = finalizeExtraction(e('embrace AI as a core productivity multiplier'), job);
  assert.equal(tools.ai_component, false);
  assert.equal(tools.ai_tools_required, true);
  assert.equal(finalizeExtraction(e('We build LLM agents for support'), job).ai_component, true);
});

test('finalizeExtraction: AI claims need their own quote', () => {
  const job = { title: 'Analyst', description: 'Utilizes generative AI responsibly. Our product is an AI agent for support.', source: 'x', raw: {} };
  const same = finalizeExtraction({ seniority: 'unknown', seniority_evidence: null, ai_evidence: 'Utilizes generative AI responsibly', ai_component: true,
    ai_tools_evidence: 'Utilizes generative AI responsibly', ai_tools_required: true }, job);
  assert.equal(same.ai_component, false);
  assert.equal(same.ai_tools_required, true);
  const product = finalizeExtraction({ seniority: 'unknown', seniority_evidence: null, ai_evidence: 'Our product is an AI agent for support', ai_component: true,
    ai_tools_evidence: null, ai_tools_required: false }, job);
  assert.equal(product.ai_component, true);
  const invented = finalizeExtraction({ seniority: 'unknown', seniority_evidence: null, ai_evidence: 'builds LLM pipelines', ai_component: true,
    ai_tools_evidence: null, ai_tools_required: false }, job);
  assert.equal(invented.ai_component, false);
});

test('finalizeExtraction: with prompt v4 the relation decides, and still needs its quote', () => {
  const job = { title: 'Engineer', description: 'Use Claude Code daily. You will build LLM agents. We help shops with automation and AI.', source: 'x', raw: {} };
  const e = (ai_relation, ai_evidence) => finalizeExtraction({ seniority: 'unknown', seniority_evidence: null, ai_relation, ai_evidence,
    ai_tools_evidence: null, ai_tools_required: false }, job);
  assert.equal(e('builds_ai', 'build LLM agents').ai_component, true);
  assert.equal(e('sells_ai', 'We sell AI agents').ai_component, false); // the quote is not in the posting
  assert.equal(e('only_mentions_ai', 'automation and AI').ai_component, false);
  const tools = e('uses_ai_tools', 'Use Claude Code daily');
  assert.deepEqual([tools.ai_component, tools.ai_tools_required], [false, true]);
  assert.equal(e('none', null).ai_tools_required, false);
  assert.equal(readAnswer({ ai_component: true }).ai_component, true); // v3 answers stay as they are
});
