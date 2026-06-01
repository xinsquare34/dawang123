# Phase 6 Local Build And First Real Offline Dossier

Phase 6 closes two hard validation loops:

1. User-side local npm/typecheck/build/dev verification.
2. First user-provided offline market data institutional dossier.

Hermes remains a research, backtesting, paper, dry-run, testnet-ready, and manual review candidate system. It does not connect to real exchanges, does not save API credentials, does not submit real orders, and does not provide investment advice.

## Required User Build Evidence

The user must run locally:

```bash
npm install
npm run typecheck
npm run build
npm run dev
npm run test
npm run audit:safety
npm run audit:research
```

The user should return command output and a browser screenshot.

## Required Offline Data Evidence

The user must provide:

```text
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.csv
data/user_offline/BTCUSDT_5m_2024_2025_user_offline.meta.json
```

The metadata must identify provenance and must not include secrets, credentials, or account information.

## Dossier Output

The first real offline dataset trial exports:

- institutional dossier Markdown
- institutional dossier JSON
- dataset manifest
- data lineage
- experiment record
- strategy version
- reproducible run result
- artifact manifest with hashes

Historical offline data does not imply future performance. MVP live execution is always prohibited.
