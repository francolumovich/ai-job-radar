// Is a posting a software development role? Decided from the title, conservatively: a posting is "not_dev" only
// when the title names a non-development job and nothing in it names development. Everything else stays
// "dev" or "unknown", and only "not_dev" is discarded, because discarding a real development role costs more
// than reviewing a sales one by hand.

const DEV = /\b(engineer(?:s|ing)?|developers?|desarrollador(?:a|es)?|programador(?:a)?|programmer|ingenier[oa]s?|software|sre|devops|back-?end|front-?end|full[- ]?stack|mobile|ios|android|data (?:engineer|scientist|analyst)s?|engineering manager|machine learning|ml engineer|architect|arquitect[oa](?:\/a)?|tech lead|cto)\b/i;
const NOT_DEV = /\b(account executive|account manager|key accounts?|sales|ventas|vendas|bdr|sdr|business development|marketing|growth|community|copywriter|creative strategist|recruiter|sourcer|talent|candidate experience|people partner|accountant|contador(?:a)?|financ\w*|equity|compliance|legal|paralegal|counsel|public affairs|customer success|customer advocacy|renewals|partnerships?|partner leader|product manager|product owner|product designer|designer|project manager|implementation manager|consultor(?:a)?|consultant|operations analyst|sales operations|insights|strategy|planning|market manager|market associate|inspector|data entry|data labeling|labeling|annotation|titler|rater|agent|asesor(?:a)?|atendimento|loja|store|trainee|intern|pasant[ií]a|pr[áa]cticas|est[áa]gio|fraud|risk|audit|sox|support)\b/i;

/** 'dev', 'not_dev' or 'unknown' from the title. */
export function roleFromTitle(title) {
  const t = String(title ?? '');
  if (DEV.test(t)) return 'dev';
  if (NOT_DEV.test(t)) return 'not_dev';
  return 'unknown';
}

// Work that trains or evaluates AI models through tasks: benchmark design for AI labs, reviewing how an LLM fixes
// bugs, rating, labeling. The busqueda-laboral skill discards it ("plataformas de microtareas o entrenamiento de IA").
// Read from the title and the description, because the title often looks like a normal engineering role.
const AI_TRAINING = /\b(terminal-bench|ai evaluation compan(?:y|ies)|evaluation benchmarks?|benchmarks? that tests?|expert-level benchmarks?|tasks? for ai agents?|challenges? for ai agents?|llm performance|challenging for llms|train(?:ing)? (?:ai|llms?|language models)|rlhf|human feedback|task[- ]based compensation|data annotation|data labeling|annotators?|ai trainers?|ai tutors?|raters?)\b/i;

/** The phrase that marks the posting as AI-training or microtask work, or null. */
export function aiTrainingWork(title, description) {
  const m = `${title ?? ''}\n${description ?? ''}`.match(AI_TRAINING);
  return m ? m[1] : null;
}

const INTERNSHIP = /\b(intern|internship|trainee|pasant[ií]a|pr[áa]cticas|est[áa]gio)\b/i;
export const isInternship = (title) => INTERNSHIP.test(String(title ?? ''));
