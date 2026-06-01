# Phase 15 Institutional Batch Validation Report

Status: completed for Batch 1 and Batch 2 local validation.

Hermes remains strictly research-only. No login, no credential material, no private API, no account reads, no orders, no automated trading, and no live execution are permitted.

## Scope

Phase 15 expands from one BTCUSDT 5m public Kline dataset to a controlled multi-symbol, multi-timeframe public Kline validation pack.

Required Batch 1 and Batch 2:

- BTCUSDT 5m/15m for 2026-03 and 2026-04
- ETHUSDT 5m/15m for 2026-03 and 2026-04

## Workspace

All large Kline files and Strategy Lab outputs must remain in `k线数据分析/`.

## Required Outputs

- Download manifests and sha256 records
- Normalized Hermes CSV/meta files
- Dataset version locks
- Dataset catalog
- Coverage matrix
- Overlap audit
- Batch Strategy Lab artifacts
- Candidate triage summary
- Cross-dataset stability report
- Cross-regime audit
- Multi-timeframe consistency report
- Portfolio offline dossier
- Strategy robustness score
- Paper replay eligibility gate

## Interpretation

Candidate ranking is not a trade recommendation. Paper replay is not live trading. A 60 percent rebate is a cost scenario, not alpha. Historical public Kline validation does not imply future performance.

## Completed Batch Downloads

- BTCUSDT 5m 2026-03 and 2026-04
- BTCUSDT 15m 2026-03 and 2026-04
- ETHUSDT 5m 2026-03 and 2026-04
- ETHUSDT 15m 2026-03 and 2026-04

No failed downloads remain in the final batch report.

## Normalized Datasets

- BTCUSDT 5m: 17568 rows, quality score 100, months 2026-03/2026-04
- BTCUSDT 15m: 5856 rows, quality score 100, months 2026-03/2026-04
- ETHUSDT 5m: 17568 rows, quality score 100, months 2026-03/2026-04
- ETHUSDT 15m: 5856 rows, quality score 100, months 2026-03/2026-04

Coverage matrix: sufficient for BTC/ETH 5m/15m over 2026-03 and 2026-04.

## Strategy Lab Batch Result

Batch Strategy Lab executed 4 datasets, skipped 0, failed 0. All outputs were written under `k线数据分析/`.

## Institutional Audit Results

- Cross dataset stability: reject, score 40, reason `more_than_half_negative_after_cost`
- Cross regime audit: reject, blocked regime `failed_breakout`
- Multi-timeframe consistency: pass, score 70
- Strategy robustness: research_only, total score 73
- Paper replay eligibility: not eligible; reason `cross_regime_not_passed`

## Required Next Actions

- Add SOLUSDT 5m/15m and BTC/ETH/SOL 1h only after reviewing storage and runtime.
- Improve failed-breakout handling before expanding paper replay.
- Keep local build/typecheck/dev verification separate; this run did not verify frontend build.
- Continue to enforce no live execution.
