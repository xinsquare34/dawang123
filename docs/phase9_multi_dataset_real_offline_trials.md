# Phase 9 Multi-Dataset Real Offline Trials

Phase 9 upgrades Hermes from single user offline dataset onboarding to multi-dataset offline research.

Hermes remains a research, backtesting, paper, dry-run, testnet-ready, and manual review candidate system. It does not connect to exchanges, download data, store credential material, submit orders, or provide investment advice.

## Scope

- Catalog multiple user-provided offline CSV/meta pairs.
- Prepare multiple CSV files with local-only normalization.
- Run batch real offline trials only for ready user offline datasets.
- Produce cross-dataset, cross-regime, and multi-timeframe audits.
- Produce portfolio-level offline research dossiers.
- Keep promotion capped by data provenance, cost stress, safety, and MVP no-live policy.

## Waiting State

If no user offline CSV/meta exists, Hermes remains in `waiting_for_user_real_offline_data`. This is a WARNING state, not a BLOCKED state.

Synthetic fixtures must never be treated as user offline market data.
