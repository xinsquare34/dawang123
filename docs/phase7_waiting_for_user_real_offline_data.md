# Phase 7 Waiting For User Real Offline Data

No user-provided real offline CSV and metadata pair is currently available in `data/user_offline/`.

Hermes will not fabricate real data, will not use synthetic fixtures as real data, and will not claim a real offline trial was completed.

## Required Files

```text
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.csv
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.meta.json
```

## Required CSV Columns

```text
timestamp,open,high,low,close,volume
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

## Boundary

This remains research only. Offline data does not imply future performance and does not permit live execution.
