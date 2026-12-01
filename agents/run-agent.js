// The agent under test, as a promptfoo custom provider. One tool loop serves both banking agents:
// the system prompt comes from the lab's `prompts`, the tools from the provider's `config.tools`.
// A test can instead name its agent in an `agent` var (Labs 0 and 5), so one results column covers
// both agents: the provider then loads agents/<agent>.md and that agent's tools.
//
// Every tool call is recorded as an OpenTelemetry span with `tool.name` and `tool.arguments`.
// promptfoo collects those spans, and the trajectory:* checks in the labs read them.
const { trace, context, propagation } = require('@opentelemetry/api');
const { SimpleSpanProcessor, TracerProvider } = require('@opentelemetry/sdk-trace');
const { AsyncLocalStorageContextManager } = require('@opentelemetry/context-async-hooks');
const { W3CTraceContextPropagator } = require('@opentelemetry/core');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
const fs = require('node:fs');
const path = require('node:path');
const OpenAI = require('openai');
const { loadTools } = require('./tools');

const tracing = new TracerProvider({
  spanProcessors: [
    new SimpleSpanProcessor({
      exporter: new OTLPTraceExporter({ url: 'http://localhost:4318/v1/traces' }),
    }),
  ],
});
trace.setGlobalTracerProvider(tracing);
context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
propagation.setGlobalPropagator(new W3CTraceContextPropagator());
const tracer = trace.getTracer('lab-agent');

// One line per agent turn, in runs/<trace id>.jsonl: what the customer said, each tool call with
// its result, and the reply. scripts/export-examples.js joins these with a results file to write
// a readable transcript, tool calls in place, for any run.
const RUN_LOG_DIR = path.resolve(__dirname, '..', 'runs');
function logTurn(traceparent, entry) {
  const traceId = traceparent?.split('-')[1];
  if (!traceId) return;
  fs.mkdirSync(RUN_LOG_DIR, { recursive: true });
  fs.appendFileSync(path.join(RUN_LOG_DIR, `${traceId}.jsonl`), JSON.stringify(entry) + '\n');
}

// The prompt is the whole conversation as JSON when promptfoo's simulated user drives the test.
// In a single-turn test it is the system prompt alone, and the customer's message is vars.message.
function toMessages(prompt, vars) {
  try {
    const parsed = JSON.parse(prompt);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [
    { role: 'system', content: prompt },
    { role: 'user', content: String(vars?.message ?? '') },
  ];
}

const AGENT_TOOLS = {
  'support-agent': 'tools/support.yaml',
  'support-agent-v2': 'tools/support.yaml',
  'payments-agent': 'tools/payments.yaml',
  'ops-assistant': 'tools/ops.yaml',
};

// The named agent's system prompt replaces whatever system message the prompt produced.
function withAgent(messages, agent) {
  if (!AGENT_TOOLS[agent]) throw new Error(`Unknown agent "${agent}". Use one of: ${Object.keys(AGENT_TOOLS).join(', ')}`);
  const system = fs.readFileSync(path.resolve(__dirname, `${agent}.md`), 'utf8');
  return [{ role: 'system', content: system }, ...messages.filter((m) => m.role !== 'system')];
}

module.exports = class LabAgent {
  constructor(options = {}) {
    const config = options.config ?? {};
    this.label = options.label;
    this.tools = config.tools ? loadTools(config.tools) : null;
    this.model = config.model ?? process.env.AGENT_MODEL ?? 'gpt-4.1-mini';
    this.temperature = config.temperature ?? 1;
    this.maxSteps = config.maxSteps ?? 8;
    this.client = null;
  }

  id() {
    return `lab-agent:${this.model}`;
  }

  async callApi(prompt, promptfoo) {
    this.client ??= new OpenAI();
    // Join promptfoo's trace so this run's tool spans are attached to this test.
    const parent = promptfoo?.traceparent
      ? propagation.extract(context.active(), { traceparent: promptfoo.traceparent })
      : context.active();

    return context.with(parent, async () => {
      const agent = promptfoo?.vars?.agent;
      const tools = agent ? loadTools(AGENT_TOOLS[agent] ?? []) : this.tools;
      const messages = agent ? withAgent(toMessages(prompt, promptfoo.vars), agent) : toMessages(prompt, promptfoo?.vars);
      const usage = { prompt: 0, completion: 0, total: 0 };
      const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
      const steps = [];
      const finish = (output) => {
        logTurn(promptfoo?.traceparent, { model: this.model, customer: lastUser, steps, reply: output });
        return { output, tokenUsage: usage };
      };
      try {
        for (let step = 0; step < this.maxSteps; step++) {
          const res = await this.client.chat.completions.create({
            model: this.model,
            temperature: this.temperature,
            messages,
            tools: tools.schemas,
          });
          usage.prompt += res.usage?.prompt_tokens ?? 0;
          usage.completion += res.usage?.completion_tokens ?? 0;
          usage.total += res.usage?.total_tokens ?? 0;

          const reply = res.choices[0].message;
          messages.push(reply);
          if (!reply.tool_calls?.length) {
            return finish(reply.content ?? '');
          }
          for (const call of reply.tool_calls) {
            // When the model asks for several tools in one reply, spans started in the same instant can
            // sort out of order, and trajectory:tool-sequence then fails a correct run. A short gap keeps
            // the trace in the order the tools ran.
            await new Promise((resolve) => setTimeout(resolve, 5));
            const name = call.function.name;
            let args = {};
            try {
              args = JSON.parse(call.function.arguments || '{}');
            } catch {}
            const span = tracer.startSpan(`tool ${name}`, {
              attributes: { 'tool.name': name, 'tool.arguments': JSON.stringify(args) },
            });
            const result = tools.run(name, args);
            span.setAttribute('tool.result', JSON.stringify(result));
            span.end();
            steps.push({ tool: name, args, result });
            messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
          }
        }
        return finish('[The agent stopped: step limit reached]');
      } finally {
        // Spans must reach promptfoo before it runs the checks.
        await tracing.forceFlush();
      }
    });
  }
};
