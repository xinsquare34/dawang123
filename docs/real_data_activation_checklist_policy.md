# Real Data Activation Checklist Policy

The activation checklist gates real offline Strategy Lab runs. It checks CSV presence, metadata presence, schema validity, metadata provenance, sensitive-field absence, time-series integrity, data quality, catalog readiness, local build recording, and audit status.

If CSV/meta are absent, the system remains waiting. Synthetic fixtures must not be counted as real offline data.
