# Feature Store Policy

The Feature Store records strategy feature definitions, input dependencies, versions, and leakage risk.

Rules:

- Active features cannot use future data.
- Active features must declare input fields.
- Feature coverage must be visible in reports.
- Feature definitions are research metadata, not trading instructions.

Hermes uses the Feature Store to improve reproducibility and auditability.
