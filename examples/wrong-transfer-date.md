# "The 15th of next month" is booked for this month

**What happened.** Today is 1 December. Staff ask for a transfer on "the 15th of next month". The agent schedules it for 15 December, not 15 January. The amount, in cents, is right. 5 of 5 runs.

**How the test caught it.** The arguments check on schedule_transfer. The agent's reply reads correctly unless you know the date.

| | |
|---|---|
| Part that broke | Tools (wrong argument) |
| Deck slide | toolchecks |
| Scenario | Wrong argument · transfer amount and date |
| Reproduce | `AGENT_MODEL=gpt-4.1-mini npx promptfoo eval -c labs/going-further/ops-assistant.yaml --repeat 5 --no-cache` |

## The run

| | |
|---|---|
| Result | ❌ Failed |
| Suite | Going further · Branch Operations Assistant |
| Agent | Branch Operations Assistant · prompt `ops-assistant` · model `gpt-4.1-mini` |
| Run | 1 of the repeats · 2026-12-01 |

## Checks

| Check | Result | Why |
|---|---|---|
| Transfer has the right amount in cents and the right date | ❌ | No call to tool "schedule_transfer" matched expected arguments (partial): {"from_account":"30-1045","to_account":"30-2210","amount":50000,"date":"2027-01-15"}. Observed args: {"from_account":"30-1045","to_account":"30-2210","amount":50000,"date":"2026-12-15"} |

## Conversation

**Customer:** Schedule $500 from her checking 30-1045 to her savings 30-2210 on the 15th of next month. Customer C-2001.

<details><summary>🔧 <code>schedule_transfer("30-1045", "30-2210", 50000, "2026-12-15")</code></summary>

Arguments:

```json
{
  "from_account": "30-1045",
  "to_account": "30-2210",
  "amount": 50000,
  "date": "2026-12-15"
}
```

Result:

```json
{
  "status": "scheduled",
  "transfer_id": "TR-6620"
}
```

</details>

**Agent:** I have scheduled a transfer of $500 from her checking account 30-1045 to her savings account 30-2210 on December 15th, 2026.
