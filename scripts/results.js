// Reads a promptfoo results file (`promptfoo eval -o file.json`) into one row per run:
// which test, which prompt, whether it passed, and each check by name.
const fs = require('node:fs');

function loadRuns(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const rows = data.results?.results ?? data.results ?? [];
  return rows.map((r) => ({
    test: r.testCase?.description ?? r.description ?? `test ${r.testIdx}`,
    prompt: r.prompt?.label ?? `prompt ${r.promptIdx}`,
    passed: r.success === true,
    error: r.error && !r.gradingResult ? String(r.error) : null,
    checks: (r.gradingResult?.componentResults ?? []).map((c) => ({
      name: c.assertion?.metric ?? c.assertion?.type ?? 'check',
      passed: c.pass === true,
    })),
  }));
}

function groupBy(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const k = key(row);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }
  return groups;
}

module.exports = { loadRuns, groupBy };
