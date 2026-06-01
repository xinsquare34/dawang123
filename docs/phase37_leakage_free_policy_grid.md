# Phase 37 Leakage-Free Policy Grid

Hermes remains research-only. Phase 37 is a diagnostic grid search over pre-trade-only thresholds. It does not authorize API use, testnet connection, live trading, credential storage, or order placement.

The grid varies:

- minimum edge-to-cost ratio;
- maximum target net exposure percentage.

The grid explicitly avoids realized PnL, realized no-rebate PnL, realized profit factor, or realized turnover fields for selection.

The expected output is:

- `k线数据分析/indexes/phase37_leakage_free_policy_grid.json`
- `k线数据分析/dossiers/phase37_leakage_free_policy_grid.md`
- `k线数据分析/dossiers/phase37_leakage_free_policy_grid.json`

If a policy looks promising but has too few cycles, the next action is expanded OOS validation for that exact pre-trade-only policy, not testnet or live execution.
