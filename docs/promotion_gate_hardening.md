# Promotion Gate Hardening

Phase 4 tightens Hermes promotion rules. The MVP remains live-prohibited. No level permits real exchange connectivity, API keys, automatic trading, or real order submission.

## Hard Caps

- Safety scan not PASS: L0 rejected.
- Missing experiment record: L1 maximum.
- Missing strategy version: L1 maximum.
- Missing artifact report: L2 maximum.
- Synthetic dataset: L3 maximum.
- User offline dataset with weak provenance: L3 maximum.
- Valid user offline data without out-of-sample or cost stress support: L4 maximum.
- Fragile TCA: L3 maximum.
- High rebate dependency: L1 maximum.

## Frontend Build Status

Frontend build verification is tracked as UI readiness. It does not change research promotion level, but it must be completed before user-facing acceptance.

## MVP Ceiling

The highest allowed MVP status is L6 manual review candidate. L7 is a prohibition marker, not permission to go live.

## Required Evidence

Higher promotion requires:

- versioned strategy
- experiment record
- dataset manifest
- valid provenance
- walk-forward validation
- TCA and cost stress
- artifact report
- safety scan PASS

All results are research outputs only and do not constitute investment advice.
