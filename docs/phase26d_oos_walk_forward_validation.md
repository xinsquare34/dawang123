# Phase 26-D OOS / Walk-Forward Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 26-D validates whether v4.2 is merely sample-specific. It does not tune strategy parameters and does not authorize Phase 27 by itself.

## Scope

- Source strategy: `btc_eth_relative_value_hedge_v4_2`.
- Train months: 2025-11, 2025-12, 2026-01.
- Test months: 2026-02, 2026-03, 2026-04.
- Validation units: HedgeCycle month buckets and rolling train/test windows.

## Checks

- OOS cycles exist.
- Train and test no-rebate PnL remain positive.
- Rolling walk-forward windows have enough test evidence.
- Profit factor has an observable loss denominator.
- No-trade rate does not indicate over-filtering or selection bias.

## Gate

Phase 27 expanded paper replay can only be considered if OOS/walk-forward validation is at least observe-only without blocking concerns. Testnet and live execution remain forbidden.

## Safety Boundary

No exchange connection, no API key, no account access, no order placement, no automated execution, no testnet connection, and no mainnet operation.
