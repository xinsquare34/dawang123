# Live Readiness Policy

Live Readiness Score is a planning score only. It cannot execute real trades.

Score components:

- Data Quality: 15
- Backtest Stability: 15
- Out-of-sample Result: 15
- Permutation Test: 10
- Cost After Slippage: 10
- Drawdown Control: 10
- Rebate Dependency Low: 10
- Paper Replay Stability: 10
- Human Review: 5

Grades:

- `< 60`: forbidden
- `60-75`: continue observation
- `75-85`: paper/dry-run allowed
- `85-92`: manual small test plan allowed
- `> 92`: manual live test candidate

Manual Live Test Candidate is not an order. It is a human-reviewed plan with:

- `requiresHumanConfirm = true`
- `killSwitchRequired = true`
- `realExecutionCodeIncluded = false`
- `apiKeyRequired = false`
- `exchangeConnectionRequired = false`
- `status = plan_only`
- no real order code
- no real API key handling

Any automatic live path is out of scope and blocked.
