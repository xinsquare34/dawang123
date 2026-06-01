# Phase 26-B Relative Value Hedge v4.1 Research Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 26-B repairs the BTCUSDT/ETHUSDT 15m relative-value HedgeCycle strategy after Phase 26-A completed six months of public Kline coverage.

## Scope

- Primary data: BTCUSDT 15m and ETHUSDT 15m.
- Diagnostic data: BTCUSDT 5m and ETHUSDT 5m.
- Workspace: `k线数据分析/`.
- Strategy version: `btc_eth_relative_value_hedge_v4_1`.

## Repair Logic

- Use relative-value mean reversion instead of single-leg trend chasing.
- Simulate long exposure on the weaker leg and short exposure on the stronger leg only when spread quality is high.
- Keep failed-breakout risk as a hard no-trade gate.
- Require no-rebate expected edge to clear the cost buffer before creating a simulated HedgeCycle.
- Keep 5m as diagnostic-only.
- Score the result using HedgeCycle net expectancy, profit factor, no-rebate survival, rebate dependency, and churn risk.

## Safety Boundary

This phase uses public historical data only. It does not connect to an exchange, does not use API keys, does not access accounts, does not submit orders, and does not authorize testnet or live execution.
