// Scores one posting from fields that code already decided: eligibility (lib/eligibility.mjs) and the final
// extraction (lib/extraction-rules.mjs). Same rubric as the busqueda-laboral skill; the numbers come from criteria.
//
// scorePosting({ eligibility, extraction, location, title, description, role }, criteria) returns
//   { decision: 'discard' | 'apply' | 'review' | 'skip', discard_reason, score, max, breakdown, notes }
// `location` is the source's location text (location_raw), used to recognize the home city for hybrid roles.
// `role` ('dev' | 'not_dev' | 'unknown') overrides the title rule of lib/role-rules.mjs; the evaluation passes the label.
import { injectionSign } from './injection.mjs';
import { levelFromText, seniorityFromSource } from './extraction-rules.mjs';
import { aiTrainingWork, isInternship, roleFromTitle } from './role-rules.mjs';

const lc = (s) => String(s ?? '').toLowerCase().normalize('NFKC').trim();

/** Canonical name of a technology using the aliases, lower case. */
export function canonicalTech(name, aliases = {}) {
  const k = lc(name).replace(/\s+/g, ' ');
  const alias = Object.entries(aliases).find(([a]) => lc(a) === k);
  return lc(alias ? alias[1] : k);
}

/** Stack points (0..max) and the matches that produced them. */
export function stackPoints(stack, criteria) {
  const cfg = criteria.scoring.stack;
  const aliases = criteria.stack.aliases ?? {};
  const primary = new Set(criteria.stack.primary.map((t) => canonicalTech(t, aliases)));
  const secondary = new Set(criteria.stack.secondary.map((t) => canonicalTech(t, aliases)));
  const items = [...new Set((stack ?? []).map((t) => canonicalTech(t, aliases)).filter(Boolean))].slice(0, cfg.items_considered);
  if (items.length === 0) return { points: cfg.no_stack, coverage: null, primary: [], secondary: [], missing: [] };
  const p = items.filter((t) => primary.has(t));
  const s = items.filter((t) => !primary.has(t) && secondary.has(t));
  const coverage = (p.length + cfg.secondary_weight * s.length) / items.length;
  const [t3, t2, t1] = cfg.thresholds;
  const points = coverage >= t3 ? 3 : coverage >= t2 ? 2 : coverage >= t1 ? 1 : 0;
  return { points: Math.min(points, cfg.max), coverage, primary: p, secondary: s, missing: items.filter((t) => !p.includes(t) && !s.includes(t)) };
}

function discardReason({ eligibility, extraction, location, title, description, role }, criteria) {
  const d = criteria.discard;
  if (d.non_dev_roles && (role ?? roleFromTitle(title)) === 'not_dev') return 'not a development role';
  // Prompt v4: titles such as "Growth Engineer" pass the title rule. Only 'business' discards: 'other_technical' is a
  // softer line that the small model sometimes puts on a real development role, and a missed role costs more.
  if (d.non_dev_roles && !role && extraction.role_area === 'business') return 'not a development role (tasks)';
  if (d.ai_training_work) {
    const phrase = aiTrainingWork(title, description);
    if (phrase) return `AI training or microtask work (${phrase.toLowerCase()})`;
  }
  if (d.internships && isInternship(title)) return 'internship';
  const home = lc(criteria.home_city);
  const modality = eligibility?.decided ? eligibility.modality : null;
  if (d.onsite_or_hybrid_outside_home_city && (modality === 'hybrid' || modality === 'onsite')) {
    if (!lc(location).includes(home)) return `${modality} outside ${criteria.home_city}`;
  }
  if (d.remote_restricted_to_other_country && eligibility?.decided && eligibility.remote_eligibility === 'other_country') {
    return 'remote limited to other countries';
  }
  if (d.seniority.includes(extraction.seniority)) return `seniority ${extraction.seniority}`;
  if (extraction.years_required != null && extraction.years_required >= d.min_years_required) return `${extraction.years_required} years required`;
  return null;
}

/**
 * Discards that need no model: role, location and the seniority named in the title or the source's structured
 * level. Returns the reason, or null when the posting has to go to the model. The final score still runs
 * scorePosting, so a posting that passes here can be discarded later by its years or the model's evidence.
 */
export function prescreen({ eligibility, location, title, description, source, raw }, criteria) {
  const seniority = levelFromText(title) ?? seniorityFromSource(source, raw) ?? 'unknown';
  return discardReason({ eligibility, location, title, description, extraction: { seniority, years_required: null } }, criteria);
}

// A posting with text written for an AI: the model's fields cannot be trusted, so only the discards that code decides
// alone apply (role, location, level from the title or the source).
const withoutModelFields = (input) => ({ ...input, extraction: { years_required: null,
  seniority: ['title', 'source'].includes(input.extraction.decided_by?.seniority) ? input.extraction.seniority : 'unknown' } });

export const INJECTION_NOTE = 'possible instructions to an AI in the posting';

export function scorePosting(input, criteria) {
  const { eligibility, extraction } = input;
  const sc = criteria.scoring;
  const max = sc.ai.ai_component + sc.stack.max + sc.years.up_to_3 + sc.remote_verified_argentina_or_latam + sc.salary.compatible_or_unknown;
  const suspicious = injectionSign(input.title, input.description) !== null;
  const reason = discardReason(suspicious ? withoutModelFields(input) : input, criteria);
  const notes = suspicious ? [INJECTION_NOTE] : [];

  const ai = extraction.ai_component ? sc.ai.ai_component : extraction.ai_tools_required ? sc.ai.only_ai_tools_required : sc.ai.none;
  const stack = stackPoints(extraction.stack, criteria);
  const y = extraction.years_required;
  const years = y == null ? sc.years.not_stated : y <= 3 ? sc.years.up_to_3 : y === 4 ? sc.years.exactly_4 : 0;
  const open = eligibility?.decided ? eligibility.eligible_from_argentina : null;
  const remote = open === true ? sc.remote_verified_argentina_or_latam : 0;
  if (open == null) notes.push('eligibility to confirm');
  if (eligibility?.confidence === 'low') notes.push('check the location in the posting');
  // There is no salary floor: every posting gets the point and salary is checked by hand. A floor would need the
  // salary text parsed into USD per month, which is not built yet.
  const salary = sc.salary.compatible_or_unknown;
  if (sc.salary.min_monthly_usd != null) notes.push('salary floor set but not applied');

  const breakdown = { ai, stack: stack.points, years, remote, salary };
  const score = ai + stack.points + years + remote + salary;
  const decision = reason ? 'discard' : suspicious ? 'review' : score >= criteria.thresholds.apply ? 'apply' : score >= criteria.thresholds.review ? 'review' : 'skip';
  return { decision, discard_reason: reason, score, max, breakdown, stack_detail: stack, notes };
}
