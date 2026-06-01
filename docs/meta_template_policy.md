# Meta Template Policy

Every user offline CSV must have a paired `.meta.json` file before a first real dataset trial.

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
  "notes": "User-provided offline historical OHLCV. No API key stored."
}
```

## Rules

- `sourceType` must be `user_offline`.
- `sourceLabel`, `symbol`, and `timeframe` are required.
- Metadata must not contain API keys, secrets, private keys, account identifiers, or credential material.
- Missing metadata blocks the real offline trial.
- Weak provenance lowers the promotion cap.

The metadata file documents provenance. It does not authorize live execution.
