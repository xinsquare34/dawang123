# Real Data Readiness Policy

Before running the first real offline dataset trial, Hermes scores the local CSV/meta pair.

## Score Components

- schema: 20
- provenance: 20
- row count: 20
- time integrity: 20
- data quality: 20

The report also includes a metadata score to make missing or incomplete metadata explicit.

## Verdicts

- `< 60`: `not_ready`
- `60-80`: `limited_trial`
- `> 80`: `ready_for_trial`

Missing metadata, missing CSV, sensitive metadata fields, or rejected time-series integrity produce `not_ready`.

Real offline data readiness is still research readiness only. Backtests do not imply future performance and do not authorize live trading.
