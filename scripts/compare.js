#!/usr/bin/env node
// Compares two prompt versions run on the same tests, check by check.
//   node scripts/compare.js results/lab6-mine.json v1 v2
const { loadRuns, groupBy } = require('./results');

function passRates(runs) {
  const rates = new Map();
  for (const run of runs) {
    for (const c of run.checks) {
      const r = rates.get(c.name) ?? { passed: 0, total: 0 };
      r.passed += c.passed ? 1 : 0;
      r.total += 1;
      rates.set(c.name, r);
    }
  }
  return rates;
}

function compare(runs, before, after) {
  const byPrompt = groupBy(runs, (r) => r.prompt);
  const a = byPrompt.get(before) ?? [];
  const b = byPrompt.get(after) ?? [];
  if (!a.length || !b.length) {
    throw new Error(`No runs for "${before}" or "${after}". Prompt labels found: ${[...byPrompt.keys()].join(', ')}`);
  }
  const ra = passRates(a);
  const rb = passRates(b);
  const names = [...new Set([...ra.keys(), ...rb.keys()])];
  const checks = names.map((name) => {
    const x = ra.get(name) ?? { passed: 0, total: 0 };
    const y = rb.get(name) ?? { passed: 0, total: 0 };
    const fx = x.total ? x.passed / x.total : 0;
    const fy = y.total ? y.passed / y.total : 0;
    const change = fy > fx ? 'Improved' : fy < fx ? 'Regressed' : 'Same';
    return { name, before: x, after: y, change };
  });
  const runsPassed = (rs) => `${rs.filter((r) => r.passed).length} / ${rs.length}`;
  return { before: { label: before, runs: runsPassed(a) }, after: { label: after, runs: runsPassed(b) }, checks };
}

function main([file, before = 'v1', after = 'v2']) {
  if (!file) {
    console.error('Usage: npm run compare -- <results.json> [before-label] [after-label]');
    process.exit(2);
  }
  const result = compare(loadRuns(file), before, after);
  console.log(`\n${result.before.label} (baseline): ${result.before.runs} runs passed  →  ${result.after.label}: ${result.after.runs} runs passed\n`);
  for (const c of result.checks) {
    const fmt = (r) => `${r.passed}/${r.total}`.padStart(6);
    console.log(`  ${c.change.padEnd(10)} ${fmt(c.before)} → ${fmt(c.after)}   ${c.name}`);
  }
  process.exitCode = result.checks.some((c) => c.change === 'Regressed') ? 1 : 0;
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { compare };
