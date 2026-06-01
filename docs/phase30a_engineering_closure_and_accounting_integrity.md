# Phase 30-A Engineering Closure and Accounting Integrity

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 30-A pauses strategy expansion and fixes two audit issues before any next phase:

1. Local engineering closure must be verifiable now that Node/npm are installed.
2. HedgeCycle profit factor must not be treated as valid when the loss denominator is missing.

## Accounting Rule

Primary performance is HedgeCycle / DualAccount / Combined Portfolio Net Result. Single-leg metrics remain diagnostic only.

Profit factor net is valid only when:

- positive HedgeCycle net PnL sum is observed;
- negative HedgeCycle net PnL denominator is observed;
- the scope is `hedge_cycle_primary`.

If accepted cycles have no losing HedgeCycle, `profitFactorNet` remains `null`, and promotion must be capped. This is not a failure of PnL arithmetic; it is a sample limitation.

## Formula

Long leg:

`grossPnl = (exitPrice - entryPrice) * quantity`

Short leg:

`grossPnl = (entryPrice - exitPrice) * quantity`

Leg net:

`netPnl = grossPnl - feePaid + rebateReceived - slippageCost - fundingCost`

HedgeCycle net:

`hedgeCycleNetPnl = longLeg.netPnl + shortLeg.netPnl - executionMismatchCost`

No rebate:

`hedgeCycleNetWithoutRebate = longLeg.grossPnl + shortLeg.grossPnl - totalFee - totalSlippage - totalFunding - executionMismatchCost`

With rebate:

`hedgeCycleNetWithRebate = hedgeCycleNetWithoutRebate + totalRebate`

## Stale Artifact Policy

Existing artifacts are not deleted. Any artifact affected by missing profit-factor denominator is marked stale or diagnostic-only in:

`k线数据分析/indexes/accounting_affected_stale_artifacts.json`

Corrected accounting artifacts replace them for future review.

## Local Engineering Closure

The project must report:

- Node version;
- npm version;
- package scripts;
- package-lock status;
- node_modules status;
- Next build artifact status;
- frontend build verification status;
- frontend dev verification status.

Build/dev success must come from actual commands, not assumptions.

## Safety Boundary

This phase does not connect to exchanges, store credentials, read account data, place orders, start testnet trading, or authorize live execution.
