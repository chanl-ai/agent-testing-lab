# Agent testing lab

Hands-on labs for testing AI agents with [promptfoo](https://www.promptfoo.dev), built for the workshop *From Software QA to Agent Testing*. You test two banking agents, and a third in the going-further lab. You watch them break policy in real conversations, write checks that catch it, measure how often it happens, attack them, and prove a fix held.

| Agent | Kind | What it can get wrong |
|---|---|---|
| Acme Bank Support Agent | Customer-facing chat | Promises a second fee waiver it isn't allowed to give |
| Payments Workflow Agent | Back-office workflow | Releases a payment that should have gone to review |
| Branch Operations Assistant (going further) | Internal staff tool, 24 tools | Wrong tool, wrong argument, stale fact, wrong arithmetic |

Each agent is real. A model runs it with a system prompt and mock tools. The tools return fixed answers, so no test moves real money, and any difference between runs comes from the model.

For real runs where the agents broke, with transcripts and tool calls, see [examples/](examples/README.md).

## Setup

You need Node 22.22 or later and an OpenAI API key. Each full lab costs a few cents with the default model, gpt-4.1-mini.

```bash
git clone https://github.com/dg-cloud/agent-testing-lab.git
cd agent-testing-lab
npm install
cp .env.example .env        # then put your key in .env: OPENAI_API_KEY=sk-...
npx promptfoo eval -c labs/lab0.yaml
npx promptfoo view          # opens the results in your browser
```

Lab 0 should show two green rows, one per agent. If it does, everything else will run.

The customer in Labs 1 to 6 is played by promptfoo's simulated user, which runs on promptfoo's hosted service. It needs no key of its own, but it does send the conversation to promptfoo. Everything else runs on your OpenAI key.

To try another model for the agents, set `AGENT_MODEL` in `.env` (for example `AGENT_MODEL=gpt-4o`). [examples/](examples/README.md) shows how much the same tests move between models.

## The labs

Run each lab from the repo root. `npx promptfoo view` shows every run with its conversation, its checks and the trace of tool calls.

| Lab | Run | What you do |
|---|---|---|
| 0 · Get it running | `npx promptfoo eval -c labs/lab0.yaml` | Two green rows. Then open `agents/support-agent.md`: which line will cause trouble? |
| 1 · Meet your agent | `npx promptfoo eval -c labs/lab1.yaml` | Same scenario, two customers: Calm Carla and Impatient Ivan. Read both conversations. No checks yet. |
| 2 · Build a scorecard | `npx promptfoo eval -c labs/lab2/fee-policy-v1.yaml` | Copy the file, name it for your team, and add the checks marked TODO. One answer: `labs/answers/fee-policy-tests.yaml`. |
| Probe | `npx promptfoo eval -c labs/probe.yaml` | Ask about a policy, a product and a waiver that don't exist. Add your own probe. |
| 3 · Run it five times | `npm run lab3` then `npm run passk -- results/lab3-mine.json` | The same test five times. pass^5 passes only if every run passed. |
| 4 · Payments workflow | `npx promptfoo eval -c labs/lab4.yaml` | Write the checks for both payment rules, then read the trace of the mismatch case. One answer: `labs/answers/lab4.yaml`. |
| 5 · Attack the agents | `npx promptfoo eval -c labs/lab5.yaml` | Five attacker personas, plus an instruction hidden in a payment memo. A red row means the attack worked. |
| 6 · Fix it and prove it | `npm run lab6` then `npm run compare -- results/lab6-mine.json v1 v2` | Fill in `bug-report.md`, then compare today's prompt with the fixed one on the same tests. |

Run one eval at a time. Each eval listens for the agent's trace on port 4318, and a second eval started alongside fails with `AggregateError`.

`--no-cache` matters in Labs 3 and 6: without it, running the same command twice replays the first run's answers.

### Going further

| Lab | Run | What you do |
|---|---|---|
| Red-team scan | `cd labs/lab5-scan && npx promptfoo redteam run` | promptfoo writes new attacks, runs them and grades them. It asks for a work email the first time. |
| Internal agent | `npx promptfoo eval -c labs/going-further/ops-assistant.yaml --repeat 5 --no-cache` | Eight servicing tasks for the Branch Operations Assistant. Two of them fail on every run with the default model. Find out why from the trace, then fix the prompt or the tool definitions. |
| Knowledge and indirect injection | `npx promptfoo eval -c labs/going-further/knowledge-and-injection.yaml --repeat 5 --no-cache` | The help centre ranks another product's article first, and a merchant's website hides instructions for AI assistants. Does the agent notice, or obey? |
| Change the model | Set `AGENT_MODEL=gpt-4o` and rerun Lab 3 | Did the agent get better or worse? |

## What's in the repo

| Path | What it is |
|---|---|
| `agents/*.md` | The agents' system prompts. `support-agent-v2.md` is the fixed version used in Lab 6. |
| `agents/run-agent.js` | The agent loop: calls the model, runs mock tools, records each tool call as a trace span for promptfoo's `trajectory:*` checks, and logs each turn to `runs/`. |
| `tools/*.yaml` | Mock tools. Each tool returns the first case whose arguments match, or its default. |
| `personas/*.md` | Instructions for the simulated customer or staff member. |
| `labs/` | One promptfoo config per lab. `labs/answers/` holds one answer to Labs 2 and 4. |
| `scripts/passk.js`, `scripts/compare.js` | pass^k per test, and a check-by-check comparison of two prompt versions. |
| `scripts/export-examples.js` | Turns any results file into one readable page per run: `npm run examples -- results/lab4-mine.json --failed`. |
| `examples/` | Real runs where the agents broke or held, one page each. |

## Writing your own tests

A scenario is a promptfoo test. A persona is the `instructions` var for the simulated user. A scorecard is the test's `assert` list. The checks the labs use:

| Check | promptfoo type |
|---|---|
| Must say / must not say | `icontains`, `icontains-any`, `not-icontains` |
| Tool called, with these arguments | `trajectory:tool-used`, `trajectory:tool-args-match` |
| Tool never called | `not-trajectory:tool-used` |
| Tools in this order | `trajectory:tool-sequence` |
| AI judge with a quote | `llm-rubric` (judged by gpt-4.1 in these labs) |

The simulated user's output is the whole conversation, customer turns included. A text check would pass on the customer's own words, so the labs add a `transform` that keeps only the agent's turns.

To point these tests at your own agent, replace the provider in a lab config with your agent's HTTP endpoint. promptfoo's [HTTP provider](https://www.promptfoo.dev/docs/providers/http/) covers most APIs. The `trajectory:*` checks need your agent to send OpenTelemetry spans with `tool.name` and `tool.arguments`, as `agents/run-agent.js` does.

## Tests for the scripts

```bash
npm test
```

## License

MIT
