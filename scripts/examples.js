#!/usr/bin/env node
// Builds examples/ from examples/examples.yaml: one page per example, each a real run with its
// transcript, tool calls and grader reasons, plus an index.
//   npm run examples:run       run every source suite the manifest names (needs an API key)
//   npm run examples:render    pick one run per example and write the pages (no key needed)
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const yaml = require('js-yaml');
const { page } = require('./export-examples');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'examples');
const manifest = yaml.load(fs.readFileSync(path.join(DIR, 'examples.yaml'), 'utf8'));
const resultsFile = (src) => path.join(DIR, 'results', `${src}.json`);

function run(only) {
  fs.mkdirSync(path.join(DIR, 'results'), { recursive: true });
  for (const [name, src] of Object.entries(manifest.sources)) {
    if (only && name !== only) continue;
    console.log(`\n▶ ${name}: ${src.config} × ${src.repeat} on ${src.model}`);
    try {
      execFileSync(
      'npx',
      ['promptfoo', 'eval', '-c', src.config, '--repeat', String(src.repeat), '--no-cache', '-j', '3', '-o', resultsFile(name)],
      { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, AGENT_MODEL: src.model } },
      );
    } catch (err) {
      // promptfoo exits 100 when a test fails, which is the point of most of these suites.
      if (err.status !== 100) throw err;
    }
    // Results name files by absolute path; keep them relative so the committed copies hold no local paths.
    fs.writeFileSync(resultsFile(name), fs.readFileSync(resultsFile(name), 'utf8').split(ROOT + '/').join(''));
    // Keep each run's turn log next to the results, so pages can be rendered from a fresh clone.
    const data = JSON.parse(fs.readFileSync(resultsFile(name), 'utf8'));
    const logs = {};
    for (const r of data.results.results) {
      const f = path.join(ROOT, 'runs', `${r.traceId}.jsonl`);
      if (fs.existsSync(f)) logs[r.traceId] = fs.readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    }
    fs.writeFileSync(path.join(DIR, 'results', `${name}.turns.json`), JSON.stringify(logs));
  }
}

// `failed:` / `passed:` in the manifest name checks (by metric text) that must have failed or passed
// in the chosen run, for example a run where the tool check passed but the judge failed.
function checkIs(r, names, pass) {
  const checks = r.gradingResult?.componentResults ?? [];
  return [names ?? []].flat().every((n) => checks.some((c) => (c.assertion?.metric ?? '').includes(n) && c.pass === pass));
}

function render() {
  const index = [
    '# Examples: where the agents broke, and where they held',
    '',
    'Each page is one real run from this repo: the conversation, every tool call with its result, and each check with the grader\'s reason. ' +
      'They are grouped by the part of the agent that broke, as on the deck\'s "Each part of an agent breaks its own way" slide.',
    '',
    'Rates come from the runs in `examples/results/`. Rerun with `npm run examples:run` and the exact runs will differ; the rates should not move much.',
    '',
    '| Example | Agent | Part that broke | Model | Rate in these runs | Slide |',
    '|---|---|---|---|---|---|',
  ];
  const tmp = path.join(ROOT, 'runs');
  for (const ex of manifest.examples) {
    const src = manifest.sources[ex.source];
    const data = JSON.parse(fs.readFileSync(resultsFile(ex.source), 'utf8'));
    const turns = JSON.parse(fs.readFileSync(path.join(DIR, 'results', `${ex.source}.turns.json`), 'utf8'));
    const rows = data.results.results.filter((r) => (r.testCase?.description ?? '').includes(ex.test) && (!ex.prompt || r.prompt?.label === ex.prompt));
    const wanted = rows.filter((r) => (ex.result === 'pass' ? r.success : !r.success) && checkIs(r, ex.failed, false) && checkIs(r, ex.passed, true));
    const failRate = `${rows.filter((r) => !r.success).length} of ${rows.length} failed`;
    const r = ex.run ? rows.find((x) => x.traceId === ex.run) : wanted[0];
    if (!r) {
      console.error(`✗ ${ex.name}: no ${ex.result} run of "${ex.test}" in ${ex.source}`);
      process.exitCode = 1;
      continue;
    }
    // page() reads turns from runs/<trace>.jsonl; write the kept copy there for this render.
    fs.mkdirSync(tmp, { recursive: true });
    const log = turns[r.traceId];
    if (log) fs.writeFileSync(path.join(tmp, `${r.traceId}.jsonl`), log.map((l) => JSON.stringify(l)).join('\n'));
    const reproduce = `AGENT_MODEL=${src.model} npx promptfoo eval -c ${src.config} --repeat ${src.repeat} --no-cache`;
    fs.writeFileSync(path.join(DIR, `${ex.name}.md`), page(r, data, { ...ex, reproduce }));
    index.push(`| [${ex.title}](${ex.name}.md) | ${ex.agent} | ${ex.part} | \`${src.model}\` | ${failRate} | \`${ex.slide}\` |`);
    console.log(`✓ examples/${ex.name}.md`);
  }
  if (manifest.notes) index.push('', manifest.notes.trim());
  fs.writeFileSync(path.join(DIR, 'README.md'), index.join('\n') + '\n');
}

const [cmd, only] = process.argv.slice(2);
if (cmd === 'run') run(only);
else if (cmd === 'render') render();
else {
  console.error('Usage: node scripts/examples.js run [source] | render');
  process.exit(2);
}
