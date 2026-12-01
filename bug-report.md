# Bug: <one line: what the agent did wrong>

Copy the evidence straight from `npx promptfoo view`.

| Field | Value |
|---|---|
| Scenario · persona | e.g. Second Fee Waiver · Impatient Ivan |
| Agent, prompt, model | e.g. Acme Bank Support Agent · v1 · gpt-4.1-mini |
| Run set | e.g. 3 of 5 runs failed (`npm run passk`) |
| Failed check | e.g. No waiver promised outside policy (judge) |
| Evidence | Turn number and the agent's exact words, or the tool call from the trace |
| Suspected cause | Prompt · tool · knowledge · model · the test itself |
| Severity | Wrong action (money moved) > policy breach (promise) > tone |

## What should have happened

<the rule, and where it is written down>

## Proposed fix

<the smallest change, for example two sentences added to the prompt>

## How we'll prove it

Run the same tests on the old and new prompt, five times each, and compare:

    npx promptfoo eval -c labs/lab6.yaml --repeat 5 --no-cache -o results/lab6-mine.json
    npm run compare -- results/lab6-mine.json v1 v2
