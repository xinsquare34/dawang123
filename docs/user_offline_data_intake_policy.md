# User Offline Data Intake Policy

Hermes accepts user-provided offline CSV files for research only. It does not download data, does not connect to exchanges, does not save credentials, and does not submit orders.

## Required Pair

```text
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.csv
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.meta.json
```

## Required Metadata

```json
{
  "sourceLabel": "user_offline_export",
  "exchangeLabel": "user_provided_exchange_name",
  "symbol": "BTCUSDT",
  "timeframe": "5m",
  "sourceType": "user_offline",
  "exportedAt": "2026-05-22T00:00:00.000Z",
  "timezone": "UTC",
  "notes": "User-provided offline historical OHLCV. No credential material stored."
}
```

## Blocking Conditions

- missing CSV
- missing metadata
- source type not `user_offline`
- missing symbol/timeframe
- forbidden sensitive metadata keys
- missing required OHLCV fields
- order book placeholder used as OHLCV input

## Non-Blocking Warning

Insufficient history can still run the trial, but the promotion cap must be lowered.

## Interpretation

Real offline data is historical research input only. Backtest results do not imply future performance and do not permit live execution.
