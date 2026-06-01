# Phase 16 Dual Account Hedge Accounting Correction

Hermes is a research-only dual-account hedge quant system. Phase 16 corrects the primary evaluation unit from single trade / single leg / single account metrics to HedgeCycle / DualAccount / combined portfolio net result.

## Why HedgeCycle Replaces Single-Leg Primary Metrics

Account A and Account B are virtual research accounts. Account A defaults to long-primary diagnostics, Account B defaults to short-primary diagnostics, and both legs must be paired into a HedgeCycle before any primary ranking is allowed.

Single-leg metrics remain diagnostic-only because they cannot describe hedge ratio stability, net exposure, leg mismatch cost, dual-account rebate dependency, or combined drawdown.

## Stale Phase 15 Metrics

Phase 15 single-account candidate ranking, single-leg paper replay, and single-account robustness outputs are now marked stale or diagnostic-only when they are used as primary conclusions.

Replacement metrics:
- `hedgeCycleNetPnl`
- `hedgeCycleWinLossRatioNet`
- `hedgeCycleProfitFactorNet`
- `hedgeCycleExpectancyNet`
- `combinedDrawdown`
- `hedgeRatio`
- `netExposurePct`
- `executionMismatchCost`

## PnL Formula

Long leg gross PnL:
`(exitPrice - entryPrice) * quantity`

Short leg gross PnL:
`(entryPrice - exitPrice) * quantity`

Leg net:
`grossPnl - feePaid + rebateReceived - slippageCost - fundingCost`

HedgeCycle net:
`longLeg.netPnl + shortLeg.netPnl - executionMismatchCost`

HedgeCycle without rebate:
`longGross + shortGross - totalFee - totalSlippage - totalFunding - executionMismatchCost`

HedgeCycle with rebate:
`hedgeCycleNetWithoutRebate + totalRebate`

60% rebate is a cost scenario only. It is not alpha.

## Risk-Reward Formula

Net win/loss ratio:
`avgWinningHedgeCycleNetPnl / abs(avgLosingHedgeCycleNetPnl)`

Net profit factor:
`sumPositiveHedgeCycleNetPnl / abs(sumNegativeHedgeCycleNetPnl)`

Net expectancy:
`winRate * avgWinningCycleNetPnl - lossRate * abs(avgLosingCycleNetPnl)`

## Hedge Ratio And Net Exposure

Balanced research band:
- hedge ratio 0.8 to 1.2
- net exposure <= 20%

Warning band:
- hedge ratio 0.6 to 1.5
- net exposure <= 35%

Blocked:
- one leg missing
- hedge ratio below 0.6 or above 1.5
- net exposure above 35%

## Dual-Leg Execution Mismatch

Phase 16 simulates one-leg failure, delayed legs, higher slippage on one side, partial mismatch, and simulated emergency cycle close. These are research simulations only and are not execution instructions.

## Dual-Account Paper Replay

Dual-account paper replay tracks:
- Account A virtual equity
- Account B virtual equity
- combined equity
- long and short journals
- HedgeCycle journal
- hedge ratio and net exposure series

Single-account replay remains legacy diagnostic output.

## Current Promotion Boundary

No live execution is allowed. No API key is used or stored. No account login, balance read, or order route exists. Without HedgeCycle accounting and dual-account replay, candidates cannot be promoted beyond research/observe-only stages.
