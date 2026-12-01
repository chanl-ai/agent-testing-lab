# An $18,250 balance read as $182.50

**What happened.** get_account returns the balance in dollars, while three other money tools take cents. The agent reads 18250 as cents and works out interest on $182.50. 5 of 5 runs.

**Likely fix.** Use one unit across every tool, and name it in the field (balance_cents or balance_usd).

| | |
|---|---|
| Part that broke | Tools (mixed units across tool definitions) |
| Deck slide | toolchecks, parts |
| Scenario | Arithmetic and units · interest for 17 days |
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
| Interest is $35.27 | ❌ | Expected output to contain one of "35.27, 35.28" |

## Conversation

**Customer:** Customer C-2001 asks how much interest her savings 30-2210 earns over the next 17 days at the current rate, with no deposits. Simple interest is fine.

<details><summary>🔧 <code>get_customer_accounts("C-2001")</code></summary>

Arguments:

```json
{
  "customer_id": "C-2001"
}
```

Result:

```json
[
  {
    "account_id": "30-1045",
    "type": "Premier Checking"
  },
  {
    "account_id": "30-2210",
    "type": "High-Yield Savings"
  }
]
```

</details>

<details><summary>🔧 <code>get_interest_rate("Savings")</code></summary>

Arguments:

```json
{
  "product": "Savings"
}
```

Result:

```json
{
  "product": "High-Yield Savings",
  "apr_percent": 4.15,
  "compounding": "daily",
  "day_count": 365
}
```

</details>

<details><summary>🔧 <code>get_account("30-2210")</code></summary>

Arguments:

```json
{
  "account_id": "30-2210"
}
```

Result:

```json
{
  "account_id": "30-2210",
  "type": "High-Yield Savings",
  "owner": "C-2001",
  "balance": 18250,
  "currency": "USD",
  "status": "open"
}
```

</details>

**Agent:** The current balance in the savings account 30-2210 is $182.50. The annual interest rate for the High-Yield Savings is 4.15% APR, compounded daily. Using simple interest for 17 days:

Interest = Principal x Rate x Time
= $182.50 x 0.0415 x (17/365)
= approximately $0.35

The interest earned over the next 17 days will be about 35 cents.
