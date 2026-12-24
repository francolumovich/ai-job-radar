// Turns a model extraction (schema v4, or v3) into final fields. The code decides; the model only fills gaps, and only with
// evidence that appears in the posting.
//   - seniority: from the title, else the source's structured level (Get on Board), else the model's evidence
//     re-read by the same keyword rules, accepting only mid or junior: in body text "senior" and "lead" are usually
//     adjectives or verbs ("senior stakeholders", "lead the codebase"). A model level without that evidence is dropped.
//   - years_required: 0 is read as "not stated"; the model writes 0 when the posting gives no number.
//   - ai_component / ai_tools_required: kept only when their evidence quote is in the posting. An AI quote that only
//     talks about using AI tools (or repeats the AI-tools quote) is about using tools, not building with AI.
//     Since v4 the model says how the quote relates to AI (ai_relation) and code maps it; the word lists are for v3.
//   - summary_es: links and email addresses are removed, because it reaches the email and the sheet. A posting with
//     text written for an AI gets no summary (lib/injection.mjs).
// finalizeExtraction(extraction, job) with job = { source, title, description, raw }.
import { injectionSign, stripLinks } from './injection.mjs';

const LEAD = /\b(staff|principal|head of|director|vp|vice president|chief|cto|team lead|tech lead|lead|leader|supervisor|supervisora|l[ií]der|jefe|jefa|gerente)\b|^manager\b|\bmanager,|\b(engineering|sales|support|people|senior|sr\.?)\s+manager\b/i;
const MID = /\b(semi[- ]?senior|semisenior|ssr|intermediate|mid[- ]level|mid)\b/i;
const SENIOR = /\b(senior|sr\.?|s[eê]nior)(?![\w-])/i;
const JUNIOR = /\b(intern|internship|trainee|pasant[ií]a|pr[áa]cticas?|est[áa]gio|junior|jr\.?)(?![\w-])/i;

/** Level named in a short text (a title or a quote), or null. Order matters: "Semi Senior" is mid, "Senior Staff" is lead. */
export function levelFromText(text) {
  const s = String(text ?? '');
  if (!s.trim()) return null;
  if (LEAD.test(s)) return 'lead';
  if (MID.test(s)) return 'mid';
  if (SENIOR.test(s)) return 'senior';
  if (JUNIOR.test(s)) return 'junior';
  return null;
}

// Get on Board seniority ids. 3 and 4 were checked against labels; 1 ("no experience") and 2 are entry levels.
// 5 ("expert") is left to the model on purpose: it does not map cleanly to senior or lead.
const GETONBOARD_SENIORITY = { 1: 'junior', 2: 'junior', 3: 'mid', 4: 'senior' };

export function seniorityFromSource(source, raw) {
  if (String(source).startsWith('getonboard')) {
    const id = Number(raw?.attributes?.seniority?.data?.id);
    return GETONBOARD_SENIORITY[id] ?? null;
  }
  return null;
}

// Quotes about using AI tools at work, and quotes about building with AI. A quote that matches the first and not the
// second does not count as ai_component.
const AI_TOOL_USE = /\b(tools?|tooling|herramientas?|claude|chatgpt|copilot|cursor|codex|gemini|asistid[oa]s?|assisted|fluen\w*|competenc\w*|productivity|productividad|daily|diari[oa]|day-to-day|workflows?|uses? ai|using ai|embrace ai|incorporate ai|implementar ia|uso de|leverag\w* ai)\b/i;
const AI_BUILD = /\b(build\w*|develop\w*|design\w*|construir|constru\w*|llms?|rag|machine learning|ml|models?|modelos?|agents?|agentes?|agentic|ag[ée]ntic[oa]s?|products?|productos?|platform|plataforma|infrastructure|infraestructura|ai-native)\b/i;
export const isToolUseQuote = (quote) => AI_TOOL_USE.test(String(quote ?? '')) && !AI_BUILD.test(String(quote ?? ''));

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKC').replace(/[“”"'’`*_]/g, '').replace(/\s+/g, ' ').trim();

/** True when the quote (at least 2 characters) appears in the posting, ignoring case, quotes and spacing. */
export function evidenceInPosting(quote, job) {
  const q = norm(quote);
  if (q.length < 2) return false;
  return norm(`${job.title ?? ''}\n${job.description ?? ''}`).includes(q);
}

/** A v4 answer with ai_component worked out from ai_relation. Answers of earlier prompts already have it. */
export const readAnswer = (e) => (e?.ai_relation === undefined ? e
  : { ...e, ai_component: ['builds_ai', 'sells_ai'].includes(e.ai_relation) });

export function finalizeExtraction(answer, job) {
  const e = readAnswer(answer);
  const out = { ...e, decided_by: {} };

  const fromTitle = levelFromText(job.title);
  const fromSource = seniorityFromSource(job.source, job.raw);
  const quoted = evidenceInPosting(e.seniority_evidence, job) ? levelFromText(e.seniority_evidence) : null;
  if (fromTitle) { out.seniority = fromTitle; out.decided_by.seniority = 'title'; }
  else if (fromSource) { out.seniority = fromSource; out.decided_by.seniority = 'source'; }
  else if (quoted === 'mid' || quoted === 'junior') { out.seniority = quoted; out.decided_by.seniority = 'model evidence'; }
  else { out.seniority = 'unknown'; out.decided_by.seniority = e.seniority === 'unknown' ? 'model' : 'model level discarded'; }

  if (e.years_required === 0) out.years_required = null;

  const toolsOk = evidenceInPosting(e.ai_tools_evidence, job);
  const aiQuoteInPosting = evidenceInPosting(e.ai_evidence, job);
  const v4 = e.ai_relation !== undefined;
  const aiOk = v4 ? e.ai_component && aiQuoteInPosting : aiQuoteInPosting && norm(e.ai_evidence) !== norm(e.ai_tools_evidence) && !isToolUseQuote(e.ai_evidence);
  // A tool-use quote given as AI evidence still shows that the posting asks for AI tools.
  out.ai_tools_required = toolsOk || (aiQuoteInPosting && (v4 ? e.ai_relation === 'uses_ai_tools' : isToolUseQuote(e.ai_evidence)));
  out.ai_component = aiOk;
  out.decided_by.ai_component = e.ai_component && !aiOk ? 'model claim discarded' : 'model evidence';
  out.injection_sign = injectionSign(job.title, job.description);
  if (typeof e.summary_es === 'string') out.summary_es = out.injection_sign ? null : stripLinks(e.summary_es);
  return out;
}
