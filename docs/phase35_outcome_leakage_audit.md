# Phase 35 Outcome Leakage Audit

Hermes remains research-only. This phase does not connect to an exchange, does not use API keys, does not place orders, and does not authorize testnet or live operation.

Phase 35 audits a critical research integrity issue: whether an accepted HedgeCycle set was selected using fields only known after the cycle closed.

The audit treats the following as outcome-derived fields when they are used inside an acceptance review:

- `hedgeCycleNetPnl`
- `hedgeCycleNetWithoutRebate`
- `hedgeCycleGrossPnl`
- `totalFee`
- `grossExposure`
- `rebateDependencyPct`

If these fields decide whether a cycle is accepted, the apparent accepted result is diagnostic only. The leakage-free comparison must use the pre-trade allowed candidate pool before realized PnL filtering.

Phase 35 outputs:

- `k线数据分析/indexes/phase35_outcome_leakage_audit.json`
- `k线数据分析/dossiers/phase35_outcome_leakage_audit.md`
- `k线数据分析/dossiers/phase35_outcome_leakage_audit.json`

If the leakage-free pool fails, the correct next step is a v4.4 strategy rebuild with pre-trade-only gates. It is not testnet, live, or API integration.
