# Phase 15 Public Kline Batch Plan

Hermes remains a local research, backtest, paper replay, and human review platform. It does not log in to exchanges, does not use credential material, does not access accounts, and does not submit orders.

All public historical Kline files must stay under `k线数据分析/`.

## Batch 1 Required

- BTCUSDT 5m 2026-03
- BTCUSDT 5m 2026-04
- BTCUSDT 15m 2026-03
- BTCUSDT 15m 2026-04

## Batch 2 Required

- ETHUSDT 5m 2026-03
- ETHUSDT 5m 2026-04
- ETHUSDT 15m 2026-03
- ETHUSDT 15m 2026-04

## Planned Later

Batch 3: SOLUSDT 5m/15m for 2026-03 and 2026-04.

Batch 4: BTCUSDT, ETHUSDT, SOLUSDT 1h for 2026-03 and 2026-04.

## Commands

```bash
node scripts/download-public-binance-klines-batch.mjs \
  --market spot \
  --symbols BTCUSDT,ETHUSDT \
  --intervals 5m,15m \
  --months 2026-03,2026-04 \
  --out-root "k线数据分析/raw_downloads/binance/" \
  --max-files 8 \
  --skip-existing true \
  --retry-count 2 \
  --fail-fast false
```

```bash
node scripts/normalize-public-kline-batch.mjs \
  --manifest-root "k线数据分析/manifests/download_manifests/"
```

```bash
node scripts/run-batch-strategy-lab.mjs \
  --input-dir "k线数据分析/normalized/user_offline/" \
  --strategy-family trend_momentum \
  --strategy-version trend_momentum_v1 \
  --out "k线数据分析/strategy_lab_runs/" \
  --max-datasets 8
```

Results are offline historical research only and are not investment advice.
