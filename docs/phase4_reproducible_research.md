# Phase 4 Reproducible Research

Phase 4 upgrades Hermes into a more reproducible local research platform. The goal is auditability, data lineage, repeatable experiments, artifact indexing, and stricter promotion caps.

Hermes still does not connect to real exchanges, does not read API keys, does not submit real orders, does not support automatic trading, and does not provide financial advice.

## Delivered Controls

- Frontend build readiness scripts and documentation.
- Real offline data import contract.
- Dataset manifest and provenance checks.
- Data lineage records for imports, cleaning, labels, splits, and resampling.
- Reproducible experiment runner with config and result hashes.
- Artifact manifest index with hash verification.
- Batch report exporter for markdown audit packets.
- Promotion gate hardening for synthetic data, weak provenance, missing artifacts, fragile TCA, and rebate dependency.
- Research replay view model for experiment audit UI.
- CI, lint, and typecheck policy.

## Data Limits

Synthetic fixtures are test fixtures only. They cannot prove real market profitability. User offline data is a research input only; historical backtests do not imply future returns.

## Promotion Caps

- Synthetic data is capped at L3.
- User offline data with weak provenance is capped at L3.
- Valid user offline data without out-of-sample or cost stress support is capped at L4.
- Valid user offline data with out-of-sample and cost stress support can reach L5 at most.
- MVP never permits live execution.

## Audit Requirement

Every serious result must be traceable to dataset manifests, experiment records, strategy versions, run hashes, artifact hashes, and safety scan status.
