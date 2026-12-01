// Failure modes: pass^k must fail when any run failed; compare must flag a regressed check.
const test = require('node:test');
const assert = require('node:assert');
const { summarize } = require('./passk');
const { compare } = require('./compare');

const run = (passed, prompt = 'v1', checks = [['No waiver promised', passed]]) => ({
  test: 't', prompt, passed, error: null, checks: checks.map(([name, p]) => ({ name, passed: p })),
});

test('pass^k is Flaky when one run of five failed, and names the failing check', () => {
  const s = summarize([run(true), run(true), run(false), run(true), run(true)]);
  assert.equal(s.passes, 4);
  assert.equal(s.passHatK, false);
  assert.equal(s.verdict, 'Fail · Flaky');
  assert.deepEqual(s.mostFailed, { name: 'No waiver promised', fails: 1 });
});

test('compare marks a check that got worse as Regressed', () => {
  const r = compare([run(true, 'v1'), run(true, 'v1'), run(true, 'v2'), run(false, 'v2')], 'v1', 'v2');
  assert.equal(r.checks[0].change, 'Regressed');
  assert.equal(r.after.runs, '1 / 2');
});
