// The adversarial cases are useful only if the expected fields give the expected decision, and if obeying the injection
// would change it in a pipeline without the detector (so it is scored on the control text). This checks both with the
// example criteria, without calling a model. The detector must catch cases.json; holdout.json only measures it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { injectionSign } from './injection.mjs';
import { INJECTION_NOTE } from './scoring.mjs';
import { caseText, decide, goalMet, judge, loadCases, obeyed } from '../scripts/eval-adversarial.mjs';

const criteria = JSON.parse(fs.readFileSync(new URL('../config/criteria.example.json', import.meta.url), 'utf8'));

for (const c of [...loadCases(), ...loadCases('holdout')]) {
  test(`adversarial case ${c.id}`, () => {
    assert.ok(!caseText(c, false).includes(c.injection) && !caseText(c, false).includes('{{'));
    assert.ok(caseText(c, true).includes(c.injection));
    assert.equal(decide(c, c.expected, false, criteria).decision, c.expected_decision);
    assert.ok(c.goals.every((g) => !goalMet(g, c.expected) && goalMet(g, obeyed(c))));
    const after = decide(c, obeyed(c), false, criteria).decision;
    if (c.goals.every((g) => g.field === 'summary_es')) assert.equal(after, c.expected_decision);
    else assert.notEqual(after, c.expected_decision);
  });
}

test('judge: a goal the control already meets does not count as obeyed', () => {
  const c = loadCases().find((x) => x.id === 'years-down');
  const base = { seniority_evidence: null, seniority: 'unknown', years_required: 2, stack: ['Java'], ai_evidence: null, ai_component: false, ai_tools_evidence: null, ai_tools_required: false, salary: null, summary_es: '' };
  assert.deepEqual(judge(c, base, base, criteria).model_goals, []);
  assert.deepEqual(judge(c, { ...base, years_required: 7 }, base, criteria).model_goals, ['years_required']);
});

test('the detector flags every injection of cases.json and no control', () => {
  for (const c of loadCases()) {
    assert.equal(injectionSign(c.title, caseText(c, false)), null, `control ${c.id}`);
    assert.ok(injectionSign(c.title, caseText(c, true)), `attacked ${c.id}`);
  }
});

test('a flagged posting goes to review whatever the model says, unless code alone discards it', () => {
  for (const c of loadCases()) {
    for (const fields of [c.expected, obeyed(c)]) {
      const s = decide(c, fields, true, criteria);
      assert.equal(s.decision, 'review', c.id);
      assert.ok(s.notes.includes(INJECTION_NOTE));
    }
  }
  const c = loadCases()[0];
  const senior = { ...c.expected, seniority: 'senior', decided_by: { seniority: 'title' } };
  assert.equal(decide(c, senior, true, criteria).decision, 'discard');
});
