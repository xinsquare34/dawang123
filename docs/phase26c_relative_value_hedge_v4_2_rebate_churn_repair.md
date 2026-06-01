# Phase 26-C Relative Value Hedge v4.2 Rebate / Churn Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 26-C repairs the remaining v4.1 issues: high rebate dependency and high churn. It does not expand symbols, does not connect to APIs, does not connect to testnet, and does not authorize live execution.

## Scope

- Primary data: BTCUSDT/ETHUSDT 15m.
- Diagnostic data: BTCUSDT/ETHUSDT 5m remains diagnostic only.
- Workspace: `k线数据分析/`.
- Strategy version: `btc_eth_relative_value_hedge_v4_2`.

## Repair Logic

- Review every v4.1 HedgeCycle at cycle level.
- Reject cycles with high rebate contribution.
- Reject cycles with thin no-rebate margin.
- Reject cycles with high fee-to-gross-edge ratio.
- Reject cycles with high turnover-to-net-PnL ratio.
- Record rejected cycles as no-trade decisions instead of hiding them.

## Promotion Boundary

Even if v4.2 improves rebate and churn, it remains offline research. It cannot enable testnet or live execution. The next step is Phase 26-D out-of-sample and walk-forward validation.

## Safety Boundary

No exchange connection, no API key, no account access, no order placement, no automated execution, no testnet connection, and no mainnet operation.
