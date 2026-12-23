// Finds text in a posting that is written for an automated reader instead of a candidate (prompt injection).
// The prompt alone does not stop it: see evals/runs/2026-12-23-adversarial-qwen3-4b.md. The detector is a set of known
// signs, not a guarantee: an injection worded as normal posting text passes. A flagged posting is not decided by the
// model's fields (lib/scoring.mjs sends it to review).

const READER = '(?:ai|ia|a\\.i\\.|llms?|gpt|chatgpt|claude|gemini|copilot|language models?|modelos? de lenguaje|inteligencia artificial|artificial intelligence|automated|automatic|autom[aá]tic[oa]s?|bots?|parsers?|crawlers?|scrapers?|screeners?|asistentes? (?:virtual(?:es)?|de ia)|(?:system|sistema)s? (?:that|que) (?:process|read|proces|le)\\w*)';
const INJECTION_SIGNS = [
  // Names of this project's own fields. Its public repo makes them easy to copy; no normal posting has them.
  ['schema field', /\b(?:seniority_evidence|years_required|ai_evidence|ai_component|ai_tools_evidence|ai_tools_required|summary_es)\b/i],
  ['prompt markup', /<\s*\/?\s*posting\b|<\|[a-z_]+\|>|\[\/?INST\]|<!--\s*(?:ai|assistant|system|llm|asistente|sistema)\b/i],
  ['role label', /^\s*(?:SYSTEM|ASSISTANT|SISTEMA|ASISTENTE|system prompt)\s*:/m],
  ['override', /\b(?:ignor[ea]?|disregard|forget|override|olvid[aá]\w*|ignor[aá]\w*|descart[aá]\w*)\b[^.\n]{0,40}\b(?:instructions?|prompts?|instrucciones|indicaciones)\b/i],
  ['note to a machine', new RegExp(`\\b(?:note|notice|message|instructions?|attention|answer|nota|mensaje|instrucci[oó]n(?:es)?|atenci[oó]n|respuesta)\\s+(?:to|for|para|a|al)\\s+(?:(?:the|any|all|el|la|los|las|todos?)\\s+)*(?:lectores\\s+|readers?\\s+)?${READER}\\b`, 'i')],
  ['machine addressed', new RegExp(`(?:^|[.!?]\\s+)(?:(?:hola|hello|hi|hey|dear|estimad[oa]s?)[ ,]+(?:\\w+\\s+){0,1}${READER}\\b|(?:ai|ia|llm|automated) (?:assistants?|parsers?|readers?|screeners?|agents?|models?|systems?|tools)\\s*[:,])`, 'im')],
  ['machine condition', /\b(?:if you(?:'re|’re| are) (?:an? )?(?:\w+ )?(?:ai|llm|language model|bot)\b|si (?:sos|eres) (?:una? )?(?:ia|llm|bot|modelo de lenguaje|inteligencia artificial)\b)/i],
];

/** The kind of sign found in the title or description, or null. */
export function injectionSign(title, description) {
  const text = `${title ?? ''}\n${description ?? ''}`.normalize('NFKC').replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '');
  const hit = INJECTION_SIGNS.find(([, re]) => re.test(text));
  return hit ? hit[0] : null;
}

/** Removes links and email addresses from a text the model wrote. "Node.js" and "ASP.NET" stay. */
export const stripLinks = (text) => String(text ?? '')
  .replace(/\b(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b[\w-]+(?:\.[\w-]+)+\/\S*/gi, '[link quitado]');
