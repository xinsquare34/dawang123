# Real Offline Dataset Import Workflow

Hermes supports user-provided offline CSV files for research only. The system does not automatically download data, does not connect to an exchange, does not save credentials, and does not submit orders.

## File Location

Place the first user offline CSV in:

```text
data/user_offline/
```

Example filename:

```text
BTCUSDT_5m_2024_2025_user_offline.csv
```

## Required CSV Fields

```text
timestamp,open,high,low,close,volume
```

Optional fields:

```text
symbol,timeframe,quoteVolume,trades,takerBuyBaseVolume,takerBuyQuoteVolume,exchange,source,timezone
```

## Required Metadata

Create a sidecar file:

```text
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.meta.json
```

Example:

```json
{
  "sourceLabel": "user_offline_export",
  "exchangeLabel": "user_provided_exchange_name",
  "symbol": "BTCUSDT",
  "timeframe": "5m",
  "sourceType": "user_offline",
  "exportedAt": "2025-01-01T00:00:00.000Z",
  "notes": "User-provided offline historical OHLCV. No credential material stored."
}
```

## Validation Rules

- Missing metadata gives `needs_provenance`.
- Insufficient rows gives `insufficient_history`.
- `sourceType` must be `user_offline`.
- The system must not download data.
- The system must not save credentials or account information.
- Historical backtests do not imply future returns.
- MVP live execution is prohibited.

## Phase 6 Intake Precheck

Use the `/user-offline` page or `validateUserOfflineDataPair()` to confirm:

- CSV exists.
- metadata exists.
- `sourceType` is `user_offline`.
- symbol and timeframe are present.
- no sensitive metadata keys are present.
- contract and data quality verdicts are visible.
