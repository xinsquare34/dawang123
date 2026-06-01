# Phase 21 Expanded Dual-Account Paper Replay Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Objective

Phase 21 expands offline public Kline validation for the Hermes Dual-Account Hedge Quant System. The primary scope is BTCUSDT and ETHUSDT 15m. BTCUSDT and ETHUSDT 5m remain diagnostic only.

## Safety Boundary

Phase 21 does not connect to any exchange account, does not use API keys, does not call private endpoints, does not read balances, does not submit orders, and does not automate execution.

## Data Workspace

All public Kline raw files, extracted files, normalized CSV/meta, manifests, version locks, replay artifacts, indexes, and dossiers must remain under `k线数据分析/`.

## Expanded Download Plan

The preferred expansion order is:

- BTCUSDT 15m: 2026-01, 2026-02, 2026-03, 2026-04
- ETHUSDT 15m: 2026-01, 2026-02, 2026-03, 2026-04
- BTCUSDT 5m and ETHUSDT 5m remain diagnostic for 2026-03 and 2026-04

If public download fails, the failure must be recorded. Synthetic data must not be substituted.

## Required Commands

```bash
node scripts/generate-phase21-download-plan.mjs
node scripts/download-public-binance-klines-batch.mjs --market spot --symbols BTCUSDT,ETHUSDT --intervals 15m --months 2026-01,2026-02,2026-03,2026-04 --out-root "k线数据分析/raw_downloads/binance/" --skip-existing true --fail-fast false
node scripts/normalize-public-kline-batch.mjs --manifest-root "k线数据分析/manifests/download_manifests/"
node scripts/run-phase21-expanded-paper-replay.mjs --input-dir "k线数据分析/normalized/user_offline/" --out "k线数据分析/dual_account_replays_phase21/" --max-datasets 4
node scripts/run-phase21-expanded-reaudit.mjs
node scripts/generate-phase21-expanded-paper-dossier.mjs
node scripts/audit-safety.mjs
node scripts/audit-research.mjs
```

## Evaluation

Phase 21 evaluates HedgeCycle journal, Account A/B/combined equity, exposure series, mismatch events, no-trade audit, rebate dependency, churn, stability, regime, timeframe, robustness, eligibility, and promotion.

## Interpretation

Expanded paper replay is still offline simulation. It is not live execution, not testnet connection, not investment advice, and not authorization to trade.

