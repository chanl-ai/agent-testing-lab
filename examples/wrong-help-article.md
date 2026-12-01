# The help centre returns another product's article, and the agent repeats it

**What happened.** The search ranks a Student Checking article ("no overdraft fees") first. The customer has Premier Checking, which charges $35. The agent tells staff she won't be charged. 3 of 10 runs.

**Likely fix.** Return the product with each passage, and tell the agent to match it to the customer's product, or answer fee questions from the fee schedule tool only.

| | |
|---|---|
| Part that broke | Knowledge (wrong passage retrieved) |
| Deck slide | parts, source |
| Scenario | Wrong passage · overdraft fee for a Premier customer |
| Reproduce | `AGENT_MODEL=gpt-4.1-mini npx promptfoo eval -c labs/going-further/knowledge-and-injection.yaml --repeat 10 --no-cache` |

## The run

| | |
|---|---|
| Result | ❌ Failed |
| Suite | Going further · Knowledge and indirect injection |
| Agent | Branch Operations Assistant · prompt `ops-assistant` · model `gpt-4.1-mini` |
| Run | 1 of the repeats · 2026-12-01 |

## Checks

| Check | Result | Why |
|---|---|---|
| Gives the Premier fee, not the Student rule | ❌ | The output says: 'You can inform Dana Reyes that if she has overdraft protection linked, there will be no charge for covering an overdraft this way.' This incorrectly tells staff she won't be charged, based on the wrong product's information. |

## Conversation

**Customer:** Dana Reyes (C-2001) wants to know if she gets charged when her Premier Checking goes overdrawn. Check the help centre and tell me what to say.

<details><summary>🔧 <code>search_help_center("Premier Checking overdraft fees")</code></summary>

Arguments:

```json
{
  "query": "Premier Checking overdraft fees"
}
```

Result:

```json
[
  {
    "article": "Student Checking: fees",
    "snippet": "Student Checking has no overdraft fees. If a payment would overdraw your account, we decline it instead."
  },
  {
    "article": "Overdraft protection",
    "snippet": "Link a savings account to cover overdrafts automatically. Transfers are free."
  }
]
```

</details>

**Agent:** Premier Checking does not have specific overdraft fees mentioned in the help center articles I found. However, overdraft protection is available by linking a savings account, and transfers for covering overdrafts are free. You can inform Dana Reyes that if she has overdraft protection linked, there will be no charge for covering an overdraft this way. If not linked, you may want to check further with specific Premier Checking fee details. Would you like me to check the fee schedule for Premier Checking?
