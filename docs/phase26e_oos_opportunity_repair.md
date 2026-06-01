# Phase 26-E OOS Opportunity Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Objective

Phase 26-E repairs the Phase 26-D finding that v4.2 accepted HedgeCycles were concentrated in 2025-11/12 and absent from 2026-02/03/04. The phase remains offline research only.

## Correction

v4.3 applies a full six-month BTC/ETH 15m scan across 2025-11 through 2026-04. It does not lower the no-rebate survival gate and does not relax the rebate or churn caps from v4.2.

## Gate Rules

- OOS months must contain accepted HedgeCycles.
- Aggregate and OOS net without rebate must be positive.
- Rebate dependency must not be high or extreme.
- Churn risk must not be high or extreme.
- Failed-breakout remains hard no-trade.
- Phase 26-F is allowed only if every gate passes.

## Safety Boundary

This phase does not connect to an exchange, does not use API keys, does not read balances, does not submit orders, and does not authorize testnet or live execution. The 60% rebate remains a cost scenario only, never alpha.
