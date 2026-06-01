# Phase 18 Dual-Account Hedge Strategy Repair

Phase 18 repairs the dual-account HedgeCycle research logic after the Phase 17 rejection. It does not expand symbols, does not add 1h data, does not connect to any exchange, does not use credentials, and does not enable real or automatic trading.

## Phase 17 Failure

Phase 17 failed under HedgeCycle primary accounting:
- HedgeCycle stability: reject
- HedgeCycle regime audit: reject
- blocked regime: failed_breakout
- Dual-account robustness: research_only
- expanded paper replay eligibility: false

Primary failure drivers:
- negative HedgeCycle net expectancy
- net profit factor below 1 on most datasets
- high or extreme rebate dependency
- failed_breakout not controlled

## Repairs Added

The repair pack adds:
- Failed Breakout Hedge Defense v2
- Hedge Intent Repair v2
- Retest-Based Hedge Entry
- Cost-Positive Hedge Filter
- Rebate Dependency Reducer
- HedgeCycle Exit Repair
- Hedge Ratio Rebalance Logic
- Leg Mismatch Defense
- HedgeCandidate Repair Lab
- Repaired Hedge Candidate Ranking

All actions are research-only or simulated-only. No module can submit orders or access accounts.

## Repaired Replay Result

The repaired candidate set `combined_repair_v1` was replayed on the same four datasets:
- BTCUSDT 5m
- BTCUSDT 15m
- ETHUSDT 5m
- ETHUSDT 15m

Repaired replay summary:
- executed datasets: 4
- failed datasets: 0
- repaired HedgeCycle count: 222
- aggregate expectancy net: negative
- aggregate net profit factor: 0.7343
- rebate dependency: high

The repair reduced low-quality churn dramatically, from 2000 Phase 17 cycles to 222 repaired cycles, but it did not yet repair the strategy enough to pass institutional HedgeCycle gates.

## Re-Audit

Repaired audit result:
- repaired stability: reject
- repaired regime: reject
- repaired timeframe consistency: pass
- repaired robustness: research_only, score 57
- repaired expanded paper replay eligibility: false
- repaired promotion: research_only

## Interpretation

The repaired candidate is better scoped but still not strong enough:
- expectancy remains negative on all four datasets
- net profit factor remains below 1
- rebate dependency remains high
- failed_breakout remains blocked

Therefore the system remains research_only. Expanded paper replay, testnet, and live execution are not allowed.

## Next Research Direction

The next repair should focus on:
- more selective HedgeIntent generation
- stronger failed_breakout avoidance before entry
- lower notional turnover
- no-rebate survival before any 60% rebate scenario
- more asymmetric but still bounded hedge ratio design

No Live Execution remains mandatory.
