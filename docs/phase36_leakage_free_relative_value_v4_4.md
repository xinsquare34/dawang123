# Phase 36 Leakage-Free Relative Value Hedge v4.4

Hermes remains research-only. This phase does not connect to an exchange, does not use API keys, does not place orders, and does not authorize testnet or live operation.

Phase 36 replaces the outcome-filtered v4.3 acceptance layer with a pre-trade-only selector. It may use:

- edge-to-cost ratio estimated before entry;
- target net exposure estimated before entry.

It must not use realized HedgeCycle PnL, realized no-rebate PnL, realized profit factor, or realized turnover-to-net-profit fields to decide whether a cycle is selected.

The default v4.4 policy is deliberately conservative:

- `minEdgeToCostRatio = 3`
- `maxTargetNetExposurePct = 0.08`
- `minCycleCountForResearchPass = 30`
- `maxRebateContributionPct = 0.5`
- no-rebate net must be positive

Even if v4.4 improves profit factor, it remains research-only unless sample size, no-rebate survival, rebate dependency, churn, stability, and human review all pass without outcome leakage.

Expected outputs:

- `k线数据分析/indexes/phase36_leakage_free_relative_value_v4_4.json`
- `k线数据分析/dossiers/phase36_leakage_free_relative_value_v4_4.md`
- `k线数据分析/dossiers/phase36_leakage_free_relative_value_v4_4.json`
- `k线数据分析/dual_account_replays_v4_4/hedge_cycle_journal.json`
