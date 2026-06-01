# Phase 7 First Real Offline Execution

Phase 7 is an offline research execution and verification phase. It is not a live trading phase.

## Goals

- Verify the local build procedure the user must run.
- Detect whether `data/user_offline/` contains a real offline CSV and matching metadata.
- Run the first real offline dataset trial only if the pair is ready.
- Generate dataset manifest, data lineage, experiment record, strategy version binding, run record, artifact manifest, and institutional dossier.
- Run safety and research audits.

## Current Gate

If no user offline CSV and metadata pair exists, Hermes must wait. Synthetic fixtures must not be used as real offline data.

## Prohibited Scope

No exchange connection, no API key storage, no live order submission, no automatic trading, no self-trading, no wash trading, and no rebate farming.

Historical backtests do not imply future performance and do not constitute investment advice.
