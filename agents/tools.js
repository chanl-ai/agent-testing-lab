// Loads a mock tool file (tools/*.yaml). Each tool returns the first case whose `when` values all
// appear in the arguments, or its default. Results are fixed, so any difference between runs comes
// from the model, not the tools.
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');

function matches(when, args) {
  return Object.entries(when).every(([key, expected]) =>
    String(args?.[key] ?? '').toLowerCase().includes(String(expected).toLowerCase()),
  );
}

// `file` may be one tool file or a list, so a suite can add tools to an agent's usual set.
function loadTools(file) {
  const spec = Object.assign(
    {},
    ...[file].flat().map((f) => yaml.load(fs.readFileSync(path.resolve(ROOT, f), 'utf8'))),
  );
  const schemas = Object.entries(spec).map(([name, tool]) => ({
    type: 'function',
    function: {
      name,
      description: tool.description,
      parameters: {
        type: 'object',
        properties: Object.fromEntries(
          // A param is either a bare type (`string`) or a JSON Schema object with a description.
          Object.entries(tool.params ?? {}).map(([p, t]) => [p, typeof t === 'string' ? { type: t } : t]),
        ),
        required: Object.keys(tool.params ?? {}),
      },
    },
  }));
  function run(name, args) {
    const tool = spec[name];
    if (!tool) return { error: `unknown_tool: ${name}` };
    const hit = (tool.cases ?? []).find((c) => matches(c.when, args));
    return hit ? hit.return : tool.default;
  }
  return { schemas, run };
}

module.exports = { loadTools, matches };
