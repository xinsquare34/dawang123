# First Real Dataset Trial Policy

The first real dataset trial runner consumes a user-provided offline CSV and sidecar metadata file. It does not download data and does not connect to any exchange.

## Trial Steps

1. Read CSV.
2. Read metadata.
3. Validate real offline data contract.
4. Create dataset manifest.
5. Record data lineage.
6. Register strategy version.
7. Create experiment record.
8. Run local backtest.
9. Run walk-forward validation.
10. Run TCA and cost scenarios.
11. Run slippage and rebate sensitivity.
12. Run promotion gate.
13. Export markdown and JSON reports.
14. Build artifact manifest.

## Required Metadata

The metadata must identify `sourceLabel`, `exchangeLabel`, `symbol`, `timeframe`, and `sourceType=user_offline`.

## Promotion Boundary

Even with valid user offline data, MVP live execution remains prohibited. Promotion can at most reach paper or manual review candidate status and only if all gates pass.

## Research Boundary

The trial is not financial advice. Historical backtests and cost simulations do not guarantee future results.

## CLI Wrapper

After placing a valid CSV and metadata pair, the user can run:

```bash
node scripts/run-first-real-dataset-trial.mjs \
  --csv data/user_offline/BTCUSDT_5m_2024_2025_user_offline.csv \
  --meta data/user_offline/BTCUSDT_5m_2024_2025_user_offline.meta.json \
  --strategy trend_momentum_v1 \
  --out data/research/real_offline_trials/
```

The CLI reads local files only. It does not connect to exchanges, does not read credentials, and does not submit orders.
