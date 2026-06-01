# Phase 8 Real Offline Data Onboarding

Hermes Phase 8 remains a local research, backtesting, paper, dry-run, testnet-ready, and manual review candidate system.

It does not connect to real exchanges, download market data, store API keys, submit real orders, or provide investment advice.

## Goal

Phase 8 removes the practical onboarding gap before the first user-provided offline dataset:

- detect CSV schemas and common field aliases;
- preview canonical OHLCV rows;
- generate a user offline metadata template;
- audit gaps, duplicates, timestamp units, and timezone assumptions;
- score real data readiness before a trial;
- record user-reported local npm/typecheck/build/dev verification;
- keep audit-research in WARNING, not BLOCKED, while no real offline CSV/meta has been provided.

## Current State

If `data/user_offline/` has no CSV/meta pair, Hermes must remain in:

`waiting_for_user_real_offline_data`

No synthetic fixture may be treated as real offline market data.

## Commands

Prepare a local CSV:

```bash
node scripts/prepare-user-offline-data.mjs \
  --input ~/Downloads/BTCUSDT_5m.csv \
  --symbol BTCUSDT \
  --timeframe 5m \
  --exchange user_provided_exchange_name \
  --out data/user_offline/
```

Record local build verification after the user actually runs npm commands:

```bash
node scripts/record-local-build-verification.mjs \
  --npmInstall pass \
  --typecheck pass \
  --build pass \
  --devServer pass \
  --url http://localhost:3000
```

Run the first real offline trial only after a valid CSV/meta pair exists:

```bash
node scripts/run-first-real-dataset-trial.mjs \
  --csv data/user_offline/BTCUSDT_5m_user_offline.csv \
  --meta data/user_offline/BTCUSDT_5m_user_offline.meta.json \
  --strategy trend_momentum_v1 \
  --out data/research/real_offline_trials/
```

Historical offline research does not imply future performance and never authorizes live execution in the MVP.
