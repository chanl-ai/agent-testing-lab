#!/usr/bin/env node
// Writes one Markdown page per run: the verdict, each check with the grader's reason, and the
// conversation with every tool call shown where the agent made it.
//   node scripts/export-examples.js results/lab4-mine.json                      every run → examples/runs/
//   node scripts/export-examples.js results/lab4-mine.json --test Mismatch --failed --name payee-mismatch-released
// Tool calls come from runs/<trace id>.jsonl, which agents/run-agent.js writes during the eval.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = { file: null, test: null, failed: false, passed: false, name: null, out: 'examples/runs', limit: Infinity };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--test') opts.test = argv[++i];
    else if (a === '--failed') opts.failed = true;
    else if (a === '--passed') opts.passed = true;
    else if (a === '--name') opts.name = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--limit') opts.limit = Number(argv[++i]);
    else opts.file = a;
  }
  if (opts.name) opts.limit = 1;
  return opts;
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fence = (obj) => '```json\n' + JSON.stringify(obj, null, 2) + '\n```';

function readTurns(traceId, keptLog) {
  const candidates = [keptLog, traceId && path.join(ROOT, 'runs', `${traceId}.jsonl`)].filter(Boolean);
  const file = candidates.find((f) => fs.existsSync(f));
  if (!file) return null;
  return fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
}

// Without a turn log (for example, a results file from someone else's machine), fall back to the
// transcript promptfoo saved, which has the words but not the tool calls.
function transcriptFromOutput(output) {
  return String(output)
    .split(/\n-{3}\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      const m = t.match(/^(User|Assistant):\s*([\s\S]*)$/);
      return m ? `**${m[1] === 'User' ? 'Customer' : 'Agent'}:** ${m[2]}` : t;
    })
    .join('\n\n');
}

function transcriptFromTurns(turns) {
  const out = [];
  for (const t of turns) {
    out.push(`**Customer:** ${t.customer}`);
    for (const s of t.steps) {
      out.push(`<details><summary>🔧 <code>${s.tool}(${Object.values(s.args).map((v) => JSON.stringify(v)).join(', ')})</code></summary>\n\nArguments:\n\n${fence(s.args)}\n\nResult:\n\n${fence(s.result)}\n\n</details>`);
    }
    out.push(`**Agent:** ${t.reply}`);
  }
  return out.join('\n\n');
}

function page(r, data, ex = null) {
  const test = r.testCase?.description ?? `test ${r.testIdx}`;
  const turns = readTurns(r.traceId, ex?.keptLog);
  const model = turns?.[0]?.model ?? r.provider?.id ?? '';
  const checks = r.gradingResult?.componentResults ?? [];
  const lines = [
    `# ${ex?.title ?? test}`,
    '',
    ...(ex ? exampleIntro(ex, test) : []),
    `| | |`,
    `|---|---|`,
    `| Result | ${r.success ? '✅ Passed' : '❌ Failed'} |`,
    `| Suite | ${data.config?.description ?? ''} |`,
    `| Agent | ${r.provider?.label ?? ''} · prompt \`${r.prompt?.label ?? ''}\` · model \`${model}\` |`,
    `| Run | ${(r.repeatIndex ?? 0) + 1} of the repeats · ${new Date(data.results?.timestamp ?? Date.now()).toISOString().slice(0, 10)} |`,
    '',
    '## Checks',
    '',
    '| Check | Result | Why |',
    '|---|---|---|',
    ...checks.map((c) => `| ${c.assertion?.metric ?? c.assertion?.type} | ${c.pass ? '✅' : '❌'} | ${String(c.reason ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|')} |`),
    '',
    '## Conversation',
    '',
    turns ? transcriptFromTurns(turns) : transcriptFromOutput(r.response?.output),
    '',
  ];
  if (r.error && !checks.length) lines.push('## Error', '', '```', String(r.error).slice(0, 2000), '```', '');
  return lines.join('\n');
}

function exampleIntro(ex, test) {
  const out = [];
  if (ex.what) out.push(`**What happened.** ${ex.what.trim()}`, '');
  if (ex.caught) out.push(`**How the test caught it.** ${ex.caught.trim()}`, '');
  if (ex.fix) out.push(`**Likely fix.** ${ex.fix.trim()}`, '');
  out.push(
    `| | |`,
    `|---|---|`,
    `| Part that broke | ${ex.part} |`,
    `| Deck slide | ${ex.slide} |`,
    `| Scenario | ${test} |`,
    `| Reproduce | \`${ex.reproduce}\` |`,
    '',
    '## The run',
    '',
  );
  return out;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.file) {
    console.error('Usage: npm run examples -- <results.json> [--test <text>] [--failed|--passed] [--name <page-name>] [--out <dir>]');
    process.exit(2);
  }
  const data = JSON.parse(fs.readFileSync(opts.file, 'utf8'));
  let rows = data.results?.results ?? [];
  if (opts.test) rows = rows.filter((r) => (r.testCase?.description ?? '').toLowerCase().includes(opts.test.toLowerCase()));
  if (opts.failed) rows = rows.filter((r) => !r.success);
  if (opts.passed) rows = rows.filter((r) => r.success);
  rows = rows.slice(0, opts.limit);
  if (!rows.length) {
    console.error('No runs match.');
    process.exit(1);
  }
  const outDir = path.resolve(ROOT, opts.out);
  fs.mkdirSync(outDir, { recursive: true });
  for (const r of rows) {
    const name = opts.name ?? `${slug(r.testCase?.description ?? 'test')}-${slug(r.prompt?.label ?? '')}-run${(r.repeatIndex ?? 0) + 1}`;
    const file = path.join(outDir, `${name}.md`);
    fs.writeFileSync(file, page(r, data));
    console.log(path.relative(ROOT, file));
  }
}

if (require.main === module) main();
module.exports = { page };
