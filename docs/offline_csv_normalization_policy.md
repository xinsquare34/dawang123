# Offline CSV Normalization Policy

Hermes accepts only user-provided local CSV files for real offline research onboarding. It does not download, fetch, stream, or connect to exchange data.

## Required Canonical Fields

- `timestamp`
- `open`
- `high`
- `low`
- `close`
- `volume`

## Supported Aliases

- timestamp: `timestamp`, `time`, `openTime`, `date`, `datetime`
- open: `open`, `o`
- high: `high`, `h`
- low: `low`, `l`
- close: `close`, `c`
- volume: `volume`, `vol`, `v`

Optional aliases are supported for quote volume, trade count, and taker buy volume fields.

## Rules

- Hermes previews normalized rows before writing files.
- Hermes never overwrites the original user CSV.
- Missing required fields block normalization.
- Unparseable timestamps block normalization.
- Invalid OHLC geometry blocks normalization.
- Alias mapping is local and deterministic.

Normalization is an input preparation step only. It is not a live data feed and not a trading signal.
