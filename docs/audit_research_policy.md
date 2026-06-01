# Audit Research Policy

`scripts/audit-research.mjs` performs local manifest and report checks. It is a research audit tool, not a live trading tool.

## Checks

- dataset manifest JSON shape
- experiment registry JSON shape
- strategy version registry JSON shape
- artifact manifest JSON shape
- missing artifact paths
- artifact hash mismatch
- synthetic datasets promoted above L3
- user offline datasets with weak provenance promoted too high
- exported reports containing prohibited recommendation terms

## Output

The script prints:

- `PASS`
- `WARNING`
- `BLOCKED`

Only `BLOCKED` should fail CI. Missing research files before the first user offline trial are allowed because the project may not yet have generated local artifacts.

## Safety Boundary

This audit never connects to exchanges, never stores credentials, and never submits real orders.
