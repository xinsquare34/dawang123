# Trial Failure Classifier Policy

Trial failures must be classified so research failures are auditable.

Categories include:

- missing data;
- missing metadata;
- invalid schema;
- invalid provenance;
- insufficient rows;
- timestamp integrity failure;
- data quality failure;
- no simulated trades;
- TCA failure;
- rebate dependency;
- promotion cap;
- missing artifact;
- safety block;
- unknown.

Unknown failures must preserve the raw error text for manual review. They must not be silently ignored.
