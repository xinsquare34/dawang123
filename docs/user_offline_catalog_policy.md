# User Offline Catalog Policy

The user offline catalog scans `data/user_offline/` for paired `.csv` and `.meta.json` files.

## Catalog Fields

- symbol
- timeframe
- sourceType
- sourceLabel
- exchangeLabel
- rowCount
- readiness score
- time integrity verdict
- data quality verdict
- file hash

## Rules

- Missing metadata blocks the dataset.
- Sensitive metadata fields block the dataset.
- `sourceType` must be `user_offline`.
- Synthetic files are not allowed in the user offline catalog.
- Duplicate symbol/timeframe/hash combinations create warnings.
- Overlapping symbol/timeframe windows create warnings.

The catalog is an audit input. It is not a live data source.
