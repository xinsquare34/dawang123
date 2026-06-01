# Rebate Dependency Policy

Fee rebates can reduce cost. They cannot be treated as risk-free alpha or the primary strategy edge.

The auditor rejects live candidacy if:

- `withoutRebatePnL < 0` and `withRebatePnL > 0`
- `rebateReceived / abs(netPnLAfterAllCosts) > 0.5`
- average edge per trade is below estimated cost buffer
- trade count is extremely high while edge is extremely thin

Possible fee-farming patterns are rejected. Hermes does not support rebate farming, wash trading, self-trading, or volume-generation strategies.

The correct interpretation is:

```text
rebate = cost reduction
rebate != strategy edge
rebate != guaranteed profit
```

Phase 1 Audit Patch exports rebate audit fields into reports:

- gross PnL
- without-rebate PnL
- with-rebate PnL
- fee paid
- rebate received
- effective fee
- slippage cost
- funding cost
- net PnL after all costs
- rebate PnL share
- rebate dependency score
- verdict and reason
