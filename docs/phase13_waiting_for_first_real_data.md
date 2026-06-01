# Phase 13 Waiting For First Real Offline Data

Research / Backtest / Paper / Testnet-ready / No Live Execution

No user-provided real offline CSV/meta pair is ready. The system remains waiting and will not fabricate a trial or use synthetic fixtures as real offline evidence.

## Expected Files

- `data/user_offline/BTCUSDT_5m_user_offline.csv`
- `data/user_offline/BTCUSDT_5m_user_offline.meta.json`

## Required CSV Columns

`timestamp,open,high,low,close,volume`

## Prepare Command

```bash
node scripts/prepare-user-offline-data.mjs --input ~/Downloads/BTCUSDT_5m.csv --symbol BTCUSDT --timeframe 5m --exchange user_provided_exchange_name --out data/user_offline/ --preview-rows 5
```

## Single Strategy Lab Command

```bash
node scripts/run-single-strategy-lab.mjs --csv data/user_offline/BTCUSDT_5m_user_offline.csv --meta data/user_offline/BTCUSDT_5m_user_offline.meta.json --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/
```

## Batch Strategy Lab Command

```bash
node scripts/run-batch-strategy-lab.mjs --input-dir data/user_offline/ --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/
```
