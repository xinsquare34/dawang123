# Phase 34 Borderline Accepted Cycle Probe

Hermes remains a research, backtest, paper, and testnet-ready planning system only. This phase does not connect to any exchange, does not store API keys, does not read accounts, and does not place orders.

Phase 34 addresses the current main research blocker: the accepted primary dual-account HedgeCycle set has positive net expectancy but no observed losing HedgeCycle, so net profit factor cannot be treated as validated.

The probe inspects the full v4.3 candidate pool and tests nearby acceptance boundaries. The key audit rule is strict:

- If a loss denominator only appears after accepting no-rebate-negative cycles, the result is diagnostic only.
- The no-rebate survival gate must not be relaxed for promotion.
- 60% rebate remains a cost improvement scenario, not alpha.
- Candidate-pool diagnostics are not trade recommendations.
- No testnet or live execution is authorized.

The expected output is:

- `k线数据分析/indexes/phase34_borderline_accepted_cycle_probe.json`
- `k线数据分析/dossiers/phase34_borderline_accepted_cycle_probe.md`
- `k线数据分析/dossiers/phase34_borderline_accepted_cycle_probe.json`

If Phase 34 finds that every real loss denominator requires violating per-cycle no-rebate survival, the next step is not live execution. The next step is strategy redesign: create organic accepted losses through better signal and exit logic while keeping no-rebate, churn, failed-breakout, and exposure gates intact.
