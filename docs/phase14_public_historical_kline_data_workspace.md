# Phase 14 Public Historical Kline Data Workspace

Hermes now uses the isolated `k线数据分析/` workspace for public historical Kline/OHLCV data. Raw downloads, extracted CSV files, normalized Hermes CSV/meta files, manifests, hashes, quality reports, Strategy Lab runs, dossiers, paper replays, candidate rankings, matrix results, indexes, and logs must stay inside that workspace.

This phase permits public static historical data downloads only. It does not log in, does not use credential material, does not read account data, does not submit orders, and does not authorize live trading.

## Workflow

```bash
node scripts/download-public-binance-klines.mjs --market spot --symbol BTCUSDT --interval 5m --start 2026-04 --end 2026-04 --out "k线数据分析/raw_downloads/binance/spot"
node scripts/normalize-public-kline-data.mjs --manifest k线数据分析/manifests/download_manifests/spot_BTCUSDT_5m_2026-04_2026-04.json
node scripts/run-single-strategy-lab.mjs --csv "k线数据分析/normalized/user_offline/BTCUSDT_5m_public_binance_user_offline.csv" --meta "k线数据分析/normalized/user_offline/BTCUSDT_5m_public_binance_user_offline.meta.json" --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out "k线数据分析/strategy_lab_runs/"
```

Backtests do not imply future performance. Candidate ranking is not a recommendation.
