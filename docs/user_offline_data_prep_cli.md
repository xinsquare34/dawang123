# User Offline Data Prep CLI

Use `scripts/prepare-user-offline-data.mjs` to prepare a user-provided CSV for Hermes.

```bash
node scripts/prepare-user-offline-data.mjs \
  --input ~/Downloads/BTCUSDT_5m.csv \
  --symbol BTCUSDT \
  --timeframe 5m \
  --exchange user_provided_exchange_name \
  --out data/user_offline/
```

## What It Does

- Reads a local CSV file.
- Detects common OHLCV field aliases.
- Builds a normalized preview.
- Writes a canonical CSV only if schema checks pass.
- Writes a paired `.meta.json` template.
- Prints the next first-trial command.

## What It Does Not Do

- It does not connect to an exchange.
- It does not download data.
- It does not read or write credential material.
- It does not submit orders.
- It does not provide investment advice.

If normalization is blocked, fix the source CSV locally and rerun the command.
