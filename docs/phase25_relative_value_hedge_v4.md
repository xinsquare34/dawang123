# Phase 25 BTC/ETH 15m Relative Value Hedge v4

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 25 starts the next safe work package: strategy repair before any testnet or live step. The strategy is BTC/ETH 15m-first, relative-value, dual-account, HedgeCycle based.

## Objective

The goal is not to increase trade count. The goal is to reduce churn, avoid failed-breakout regimes, improve no-rebate survival, and make HedgeCycle net results less dependent on fee rebate.

## Primary Strategy

- BTCUSDT/ETHUSDT 15m is the primary research pair.
- BTCUSDT/ETHUSDT 5m is diagnostic only.
- The strategy computes relative strength, volatility-adjusted spread, rolling beta, rolling correlation, trend quality, and failed-breakout risk.
- Dynamic hedge ratio is derived from rolling beta and volatility ratio.
- HedgeCycle entry is blocked when no-rebate edge is insufficient.
- 60% fee rebate is modeled only as a cost reduction, not as alpha.

## Entry Gates

- Relative strength must be meaningful.
- Spread z-score must exceed the minimum threshold.
- Rolling correlation must be sufficient for pair behavior.
- Failed-breakout risk must not be high.
- Expected move must survive no-rebate cost.
- Anti-churn cooldown must pass.

## Exit v5

Exit v5 uses spread mean reversion, spread invalidation, combined profit lock, combined loss cut, hedge ratio deviation, and time stop. Single-leg profit is not a primary exit reason.

## Research Pass Thresholds

Research pass requires positive HedgeCycle expectancy net, profit factor net above one, failed-breakout not dominant, rebate dependency not high, and churn not extreme.

## Safety Boundary

This phase does not connect to any endpoint, does not store credentials, does not submit orders, and does not authorize testnet or live execution.
