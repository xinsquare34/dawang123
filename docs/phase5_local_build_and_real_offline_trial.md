# Phase 5 Local Build And Real Offline Trial

Phase 5 prepares Hermes for user-side build verification and the first user-provided offline dataset trial. It remains a local research system.

## Scope

- Local environment verification guide.
- Static build/typecheck readiness audit.
- Real offline dataset import workflow.
- First real offline dataset trial runner.
- Dataset manifest and data lineage creation.
- Strategy version binding.
- Reproducible experiment run.
- TCA, advanced cost, slippage sensitivity, and rebate sensitivity.
- Promotion cap verification.
- Artifact manifest and institutional dossier export.

## Not In Scope

Hermes still does not connect to real exchanges, does not store credentials, does not submit real orders, does not support automatic trading, and does not provide financial advice.

## Current Environment Constraint

The current Codex environment has Node but no npm, pnpm, or yarn. Local build and dev server validation must be completed by the user on a standard Node.js LTS installation.

## Real Offline Data Warning

User offline data is a research input. Historical results do not imply future returns. Passing the offline trial does not permit live execution.
