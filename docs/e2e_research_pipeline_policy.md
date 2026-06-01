# E2E Research Pipeline Policy

The end-to-end research pipeline is a local orchestration layer for dataset manifests, experiment records, reruns, reports, artifacts, and promotion decisions.

## Modes

- `synthetic`: uses local synthetic fixtures and is capped at L3.
- `user_offline`: uses a user-provided offline CSV and sidecar metadata.

## Required Outputs

- pipeline id
- dataset manifest id
- experiment id
- run id
- report artifact id
- promotion level
- verdict
- artifact paths

## Safety Boundary

The pipeline does not connect to real exchanges, does not store credentials, does not submit real orders, and does not automate trading.

## Interpretation

Pipeline success means the research record is internally consistent. It does not mean a strategy is suitable for live trading.
