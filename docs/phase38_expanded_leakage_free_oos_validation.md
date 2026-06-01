# Phase 38 Expanded Leakage-Free OOS Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 38 validates the Phase 37 best pre-trade-only policy across the expanded BTC/ETH 15m public kline OOS month set.

The selector may only use pre-trade fields:

- edge-to-cost ratio
- target net exposure

It must not use realized HedgeCycle PnL, realized no-rebate PnL, realized rebate contribution, profit factor, or later outcomes to decide whether a cycle is selected.

The required checks are:

- real losing HedgeCycle denominator exists
- selected sample is large enough
- selected months are sufficiently distributed
- aggregate profit factor net is above one
- aggregate no-rebate net is positive
- rebate contribution is not above the policy cap

Phase 38 remains research-only. It does not authorize API keys, account access, testnet connection, live execution, order placement, or automated execution.
