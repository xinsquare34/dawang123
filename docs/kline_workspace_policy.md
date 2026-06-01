# Kline Workspace Policy

All Kline/OHLCV data files must be isolated under `k线数据分析/`.

Required subdirectories:

- `raw_downloads/`
- `extracted/`
- `normalized/user_offline/`
- `manifests/`
- `quality_reports/`
- `strategy_lab_runs/`
- `dossiers/`
- `paper_replays/`
- `candidate_rankings/`
- `matrix_results/`
- `indexes/`
- `logs/`

No large Kline CSV/ZIP/parquet files should be placed under `src/`, `tests/`, `docs/`, the project root, or normal `data/research/`.
