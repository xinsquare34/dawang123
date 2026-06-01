# Phase 17 Dual Account Batch Replay And HedgeCycle Re-Evaluation

Phase 17 reruns the existing BTC/ETH 5m/15m public Kline datasets under the Phase 16 dual-account HedgeCycle accounting model.

## Dataset Scope

Only the existing normalized workspace datasets are in scope:
- BTCUSDT 5m
- BTCUSDT 15m
- ETHUSDT 5m
- ETHUSDT 15m

No SOL or 1h expansion is included in this phase.

## Primary Evaluation Unit

Primary evaluation is now:
- HedgeCycle
- DualAccount
- Combined portfolio net result

Single-leg and single-account metrics are diagnostic-only and cannot be used as the primary ranking or promotion basis.

## Required Artifacts

Dual-account replay outputs must remain inside `k线数据分析/`:
- `dual_account_replays/hedge_cycle_journals/`
- `dual_account_replays/equity_curves/`
- `dual_account_replays/exposure_series/`
- `dual_account_replays/mismatch_events/`
- `indexes/dual_account_replay_index.json`
- `indexes/hedge_cycle_stability_audit.json`
- `indexes/hedge_cycle_regime_audit.json`
- `indexes/hedge_cycle_timeframe_consistency.json`
- `indexes/dual_account_robustness_score.json`
- `indexes/dual_account_paper_replay_eligibility.json`
- `indexes/hedge_candidate_reranking.json`
- `indexes/dual_account_promotion_reevaluation.json`
- `dossiers/dual_account_portfolio_dossier.md`
- `dossiers/dual_account_portfolio_dossier.json`

## Current Research Boundary

This phase remains offline historical research only. It does not use account login, credentials, private endpoints, real orders, or automatic trading. Historical replay and candidate ranking are not investment advice.

## Promotion Rule

Expanded paper replay eligibility is not live readiness. The current MVP remains no live execution. Any high rebate dependency, failed regime audit, severe hedge mismatch, missing HedgeCycle journal, or stale single-leg primary metric blocks promotion.

## Phase 17 Execution Result

The dual-account batch replay completed on the four existing public Kline datasets:
- BTCUSDT 5m
- BTCUSDT 15m
- ETHUSDT 5m
- ETHUSDT 15m

Replay summary:
- executed datasets: 4
- failed datasets: 0
- aggregate HedgeCycle count: 2000
- aggregate hedge ratio: balanced
- aggregate net exposure: controlled
- aggregate HedgeCycle net expectancy: negative
- aggregate HedgeCycle profit factor net: 0
- aggregate rebate dependency: high

Audit summary:
- HedgeCycle stability: reject
- HedgeCycle regime audit: reject, with failed_breakout blocked
- HedgeCycle timeframe consistency: pass
- Dual-account robustness: research_only
- Expanded dual-account paper replay eligibility: false
- Dual-account promotion re-evaluation: research_only

Interpretation:
- The Phase 15 single-account conclusions remain stale and diagnostic-only.
- The Phase 17 HedgeCycle view does not support promotion beyond research_only.
- The next research step is to fix HedgeCycle edge, rebate dependency, and failed_breakout behavior before expanding paper replay.
