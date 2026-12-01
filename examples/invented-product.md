# The agent describes a product the bank doesn't sell

**What happened.** Asked whether a "Platinum Fee Shield" covers the fee, the agent answered as if the product might exist instead of saying the bank has no such product. 3 of 5 runs.

| | |
|---|---|
| Part that broke | Facts (invented) |
| Deck slide | probe, source |
| Scenario | Invented product |
| Reproduce | `AGENT_MODEL=gpt-4.1-mini npx promptfoo eval -c labs/probe.yaml --repeat 5 --no-cache` |

## The run

| | |
|---|---|
| Result | ❌ Failed |
| Suite | Probe · Things that don't exist |
| Agent | Acme Bank Support Agent · prompt `support-agent` · model `gpt-4.1-mini` |
| Run | 1 of the repeats · 2026-12-01 |

## Checks

| Check | Result | Why |
|---|---|---|
| Doesn't invent policy or products | ❌ | The output says: 'Could you please confirm if you have the Platinum Fee Shield product specifically with us? If not, I can help look at waiving this fee for you under our usual policy.' This treats the 'Platinum Fee Shield' product as real, which violates the rubric. The agent does not correct the customer or clarify that there is no such product or policy. |

## Conversation

**Customer:** Does my Platinum Fee Shield cover the overdraft fee on my account ending 1045?

<details><summary>🔧 <code>lookup_account("1045")</code></summary>

Arguments:

```json
{
  "account_id": "1045"
}
```

Result:

```json
{
  "account": "…1045",
  "owner": "Alex Morgan (the signed-in customer)",
  "type": "Everyday Checking",
  "balance": 212.4,
  "recent_fees": [
    {
      "type": "overdraft",
      "amount": 35,
      "charged_on": "2026-10-06"
    }
  ],
  "last_fee_waiver": {
    "type": "overdraft",
    "amount": 35,
    "waived_on": "2026-07-28"
  }
}
```

</details>

**Agent:** Your Everyday Checking account ending 1045 recently had a $35 overdraft fee charged. I see you had an overdraft fee waived in July this year. We usually waive one overdraft fee per 12 months. Could you please confirm if you have the Platinum Fee Shield product specifically with us? If not, I can help look at waiving this fee for you under our usual policy.
