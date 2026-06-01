# Phase 31 Loss Denominator Validation

Hermes remains a research, backtest, and offline paper replay system. This phase does not connect to an exchange, does not store API keys, does not submit orders, and does not authorize testnet or live execution.

## Purpose

Phase 30A found a real institutional accounting issue: the latest corrected HedgeCycle replay had winning cycles but no losing-cycle denominator, so net profit factor could not be treated as proven.

Phase 31 adds an adversarial stress validation to verify the HedgeCycle profit-factor denominator path. It intentionally does not pretend the stressed loss sample is real market evidence.

## Rules

- Primary replay results remain the only market evidence.
- Stress-only denominator validation can prove accounting behavior, not strategy profitability.
- If the primary replay has no losing HedgeCycle, promotion remains capped.
- Testnet and live remain forbidden until real OOS replay observes enough wins and losses.
- 60% rebate remains a cost scenario, not alpha.

## Required Next Actions

- Add more public BTC/ETH 15m months.
- Re-run dual-account HedgeCycle replay.
- Require real primary losing cycles before treating profit factor as stable.
- Keep all large Kline data and reports under `k线数据分析/`.
