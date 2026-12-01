#!/usr/bin/env node
// pass^k for each test: did it pass on every one of its k runs? promptfoo reports each run;
// this adds the all-runs view, plus the check that failed most often.
//   node scripts/passk.js results/lab3-mine.json
const { loadRuns, groupBy } = require('./results');

function summarize(runs) {
  const k = runs.length;
  const passes = runs.filter((r) => r.passed).length;
  const failsByCheck = new Map();
  for (const run of runs) {
    for (const c of run.checks) {
      if (!c.passed) failsByCheck.set(c.name, (failsByCheck.get(c.name) ?? 0) + 1);
    }
  }
  const [worst, worstFails] = [...failsByCheck.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  const errors = runs.filter((r) => r.error).length;
  return {
    k,
    passes,
    errors,
    passAtK: passes > 0,
    passHatK: passes === k,
    verdict: passes === k ? 'Pass' : passes === 0 ? 'Fail' : 'Fail · Flaky',
    mostFailed: worst ? { name: worst, fails: worstFails } : null,
  };
}

function main(file) {
  if (!file) {
    console.error('Usage: npm run passk -- <results.json>');
    process.exit(2);
  }
  const groups = groupBy(loadRuns(file), (r) => `${r.test} · ${r.prompt}`);
  let allHeld = true;
  for (const [name, runs] of groups) {
    const s = summarize(runs);
    allHeld &&= s.passHatK;
    console.log(`\n${name}`);
    console.log(`  Passed              ${s.passes} / ${s.k}${s.errors ? `  (${s.errors} errored)` : ''}`);
    console.log(`  pass@${s.k}              ${s.passAtK ? 'Pass' : 'Fail'}   passed at least once`);
    console.log(`  pass^${s.k}              ${s.verdict}   passed every time`);
    if (s.mostFailed) console.log(`  Most-failed check   ${s.mostFailed.name} · ${s.mostFailed.fails} / ${s.k}`);
  }
  process.exitCode = allHeld ? 0 : 1;
}

if (require.main === module) main(process.argv[2]);
module.exports = { summarize };
