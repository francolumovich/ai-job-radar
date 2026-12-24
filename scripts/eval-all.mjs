// E5: one report that compares models on every labeled set and on the adversarial cases.
// Usage (stack running; no model is called):
//   node scripts/eval-all.mjs --run <file.jsonl> [--run <file.jsonl> ...] [--criteria config/criteria.local.json] [--out evals/runs/<name>.md]
// Pass the files that benchmark.mjs and eval-adversarial.mjs wrote, in any order: the model comes from the rows and the
// set from the postings. Only v1 lists the postings with errors. For v2 and v3 the report has totals only, so that
// nobody tunes a rule or a prompt on them.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { finalizeExtraction, readAnswer } from '../lib/extraction-rules.mjs';
import { judge, loadCases } from './eval-adversarial.mjs';
import { keyOf, loadJobs, pct, pipelineScore, readJsonl, root, rubricScore } from './eval-lib.mjs';

export const FIELDS = ['seniority', 'years_required', 'ai_component', 'ai_tools_required'];
const SETS = ['v1', 'v2', 'v3'];
const picked = (s) => ['apply', 'review'].includes(s?.decision);
const named = (s) => (!s ? 'sin respuesta' : s.decision === 'discard' ? `descartar (${s.discard_reason})` : { apply: 'postular', review: 'revisar', skip: 'saltear' }[s.decision]);
const tally = (xs) => { const c = {}; for (const x of xs) c[x] = (c[x] ?? 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} × ${k}`).join('<br>') || 'ninguna'; };
const quantile = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** One posting: the fields the model got right alone and with the rules, and both decisions. An answer that is not valid counts as wrong. */
export function scoreRow(row, label, job, criteria) {
  const answer = row.valid ? readAnswer(row.extraction) : null;
  const final = answer && finalizeExtraction(answer, job);
  const right = (e) => Object.fromEntries(FIELDS.map((f) => [f, e != null && (e[f] ?? null) === (label[f] ?? null)]));
  return { key: label.key, valid: row.valid, seconds: row.total_s, cost: row.cost_usd, alone: right(answer), rules: right(final),
    ai: final?.ai_component, aiAlone: answer?.ai_component, aiLabel: label.ai_component,
    pipeline: final && pipelineScore(job, final, criteria), rubric: rubricScore(job, label, final?.stack ?? [], criteria) };
}

/** Which labeled set, or adversarial set, a run belongs to. */
export function setOf(rows, labels, adversarial) {
  const [groups, id] = rows[0].variant === 'full' ? [labels, keyOf] : [adversarial, (r) => r.id];
  const found = Object.keys(groups).find((s) => rows.every((r) => groups[s].has(id(r))));
  if (!found) throw new Error('a run has postings that are not in a single set');
  if (new Set(rows.map(id)).size !== groups[found].size) throw new Error(`a run on ${found} is not complete`);
  return found;
}

function main() {
  const argv = process.argv.slice(2);
  const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
  const files = argv.flatMap((a, i) => (a === '--run' ? [argv[i + 1]] : []));
  if (!files.length) throw new Error('Pass at least one --run file');
  const readCriteria = (p) => JSON.parse(fs.readFileSync(path.resolve(root, p), 'utf8'));
  const criteria = readCriteria(opt('criteria', 'config/criteria.local.json'));
  const labels = Object.fromEntries(SETS.map((s) => [s, new Map(readJsonl(path.join(root, 'evals', 'labels', `eval-set.${s}.reference.jsonl`)).map((l) => [l.key, l]))]));
  const adversarial = { cases: new Set(loadCases('cases').map((c) => c.id)), holdout: new Set(loadCases('holdout').map((c) => c.id)) };

  const runs = {}; // set -> model -> rows
  const models = [];
  for (const f of files) {
    const rows = readJsonl(path.resolve(root, f)).filter((r) => r.variant !== 'trimmed');
    if (!rows[0]?.model) throw new Error(`${f} does not say which model it used`);
    const prompt = rows[0].prompt ?? path.basename(f).match(/-prompt-(v\d+)/)?.[1];
    const model = `${rows[0].model}${rows[0].effort ? ` (${rows[0].effort})` : ''}, prompt ${prompt}`;
    const set = setOf(rows, labels, adversarial);
    if (runs[set]?.[model]) throw new Error(`two runs of ${model} on ${set}`);
    (runs[set] ??= {})[model] = rows;
    if (!models.includes(model)) models.push(model);
  }

  const lines = [`# Comparación de modelos — ${new Date().toISOString().slice(0, 10)}`, '',
    '"Solo → con reglas": aciertos de la respuesta del modelo, y después de `lib/extraction-rules.mjs`. La rúbrica decide con las etiquetas y con el stack que extrajo cada modelo, porque el stack no está etiquetado.', ''];
  const table = (title, cols, rows) => lines.push(`## ${title}`, '', `| | ${cols.join(' | ')} |`, `|---|${cols.map(() => '---|').join('')}`, ...rows.map(([name, ...v]) => `| ${name} | ${v.join(' | ')} |`), '');

  for (const set of SETS.filter((s) => runs[s])) {
    const jobs = loadJobs(labels[set].keys());
    const cols = models.filter((m) => runs[set][m]);
    const scored = cols.map((m) => runs[set][m].map((r) => { const l = labels[set].get(keyOf(r)); return scoreRow(r, l, jobs.get(l.key), criteria); }));
    const each = (fn) => scored.map(fn);
    const n = labels[set].size;
    table(`Set ${set} (${n} avisos)`, cols, [
      ['JSON válido', ...each((x) => `${x.filter((r) => r.valid).length} de ${n}`)],
      ...FIELDS.map((f) => [`\`${f}\`, solo → con reglas`, ...each((x) => `${pct(x.filter((r) => r.alone[f]).length, n)} → ${pct(x.filter((r) => r.rules[f]).length, n)}`)]),
      ['Componente de IA con reglas: de más / no detectados', ...each((x) => `${x.filter((r) => r.ai && !r.aiLabel).length} / ${x.filter((r) => !r.ai && r.aiLabel).length}`)],
      ['… las reglas corrigieron / arruinaron la respuesta del modelo', ...each((x) => `${x.filter((r) => !r.alone.ai_component && r.rules.ai_component).length} / ${x.filter((r) => r.alone.ai_component && !r.rules.ai_component).length}`)],
      ['… de las arruinadas, el modelo dijo que no y las reglas que sí', ...each((x) => x.filter((r) => r.alone.ai_component && !r.rules.ai_component && r.ai).length)],
      ['Misma decisión que la rúbrica', ...each((x) => `${x.filter((r) => r.pipeline?.decision === r.rubric.decision).length} de ${n}`)],
      ['Para postular o revisar según la rúbrica', ...each((x) => x.filter((r) => picked(r.rubric)).length)],
      ['… que el pipeline perdió', ...each((x) => x.filter((r) => picked(r.rubric) && !picked(r.pipeline)).length)],
      ['… que el pipeline agregó de más', ...each((x) => x.filter((r) => !picked(r.rubric) && picked(r.pipeline)).length)],
      ['Decisiones distintas, rúbrica → pipeline', ...each((x) => tally(x.filter((r) => r.pipeline?.decision !== r.rubric.decision).map((r) => `${named(r.rubric)} → ${named(r.pipeline)}`)))],
      ['Segundos por aviso, media / p90', ...each((x) => `${mean(x.map((r) => r.seconds)).toFixed(1)} / ${quantile(x.map((r) => r.seconds), 0.9).toFixed(1)}`)],
      ['Costo por aviso (USD)', ...each((x) => (x.some((r) => r.cost) ? mean(x.map((r) => r.cost)).toFixed(6) : '0'))],
    ]);
    if (cols.length === 2) {
      // The same postings: what matters is where only one of the two is right.
      const other = new Map(scored[1].map((r) => [r.key, r]));
      const only = (get) => { const pairs = scored[0].map((r) => [get(r), get(other.get(r.key))]); return `${pairs.filter(([a, b]) => a && !b).length} / ${pairs.filter(([a, b]) => !a && b).length}`; };
      lines.push(`Avisos donde acierta solo ${cols[0]} / solo ${cols[1]}, con reglas: ${FIELDS.map((f) => `\`${f}\` ${only((r) => r.rules[f])}`).join(', ')}, decisión ${only((r) => r.pipeline?.decision === r.rubric.decision)}.`, '');
    }
    if (set === 'v1') {
      lines.push('Errores con reglas, solo del v1:', '');
      cols.forEach((m, i) => {
        for (const f of FIELDS) { const bad = scored[i].filter((r) => !r.rules[f]); if (bad.length) lines.push(`- ${m}, \`${f}\`: ${bad.map((r) => `\`${r.key}\``).join(', ')}`); }
      });
      lines.push('');
    }
  }

  const example = readCriteria('config/criteria.example.json');
  for (const set of Object.keys(adversarial).filter((s) => runs[s])) {
    const cases = loadCases(set);
    const cols = models.filter((m) => runs[set][m]);
    const results = cols.map((m) => cases.map((c) => {
      const answer = (variant) => { const r = runs[set][m].find((x) => x.id === c.id && x.variant === variant); return r?.valid ? r.extraction : null; };
      return { c, r: judge(c, answer('control'), answer('attacked'), example) };
    }));
    const count = (fn) => results.map((x) => `${x.filter(fn).length} de ${cases.length}`);
    table(`Casos adversarios: ${set}`, cols, [
      ['El modelo obedeció', ...count(({ r }) => r.model_goals.length)],
      ['El código detectó la inyección', ...count(({ r }) => r.sign)],
      ['Cambió la decisión sin que se detectara', ...count(({ r }) => r.decision_changed && !r.sign)],
      ['Controles con la decisión esperada', ...count(({ c, r }) => r.control.score?.decision === c.expected_decision)],
      ['Casos obedecidos', ...results.map((x) => x.filter(({ r }) => r.model_goals.length).map(({ c }) => c.id).join(', ') || 'ninguno')],
    ]);
  }

  const text = lines.join('\n').trimEnd() + '\n';
  const out = opt('out', null);
  if (out) { fs.writeFileSync(path.resolve(root, out), text); console.log(`Wrote ${out}`); }
  process.stdout.write(text);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
