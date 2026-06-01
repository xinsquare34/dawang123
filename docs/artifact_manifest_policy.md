# Artifact Manifest Policy

Hermes research artifacts must be indexed, hashed, and integrity checked. This supports local audit review only. It does not connect to real exchanges, read API keys, or submit orders.

## Artifact Types

- strategy reports
- batch reports
- TCA reports
- replay exports
- JSON artifacts

## Manifest Index

The artifact manifest records:

- artifact id
- type
- path
- sha256
- creation time
- linked experiment id
- linked run id
- linked strategy version id
- linked dataset ids
- summary
- integrity verification status

## Integrity Checks

The manifest builder detects:

- missing artifacts
- hash mismatch
- type counts
- experiment linkage
- strategy version linkage

Any missing or mismatched artifact must be treated as an audit warning before promotion.

## Report Requirement

Batch exports and strategy judgment reports should reference artifact paths and hashes. Historical or synthetic results remain research outputs and do not prove future returns.
