# Data Lineage Policy

Every dataset used in Hermes research must be traceable. The system remains local-only and does not connect to exchanges, read API keys, or submit real orders.

## Dataset Manifest

Each dataset manifest records:

- dataset id
- filename
- sha256 hash
- row count
- symbol
- timeframe
- source label
- source type
- exchange label
- import timestamps
- schema type
- data quality score
- regime coverage summary
- provenance status
- promotion cap
- warnings

## Lineage Records

Each transform records:

- dataset id
- parent dataset id
- transform type
- transform config hash
- input hash
- output hash
- notes

Supported transform types include import, clean, resample, label, and split.

## Promotion Cap From Provenance

Synthetic datasets receive a lower promotion cap. User offline datasets require source and exchange provenance before they can be considered for higher research status. Even then, MVP remains live-prohibited.

## Reporting

Important results must reference dataset manifest ids and hashes. Research conclusions without lineage are considered incomplete.
