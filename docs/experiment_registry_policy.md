# Experiment Registry Policy

Every meaningful parameter scan or validation run should create an ExperimentRecord.

The registry records:

- strategy name and version
- dataset ids
- timeframes
- parameter set hash
- tested parameter count
- validation method
- walk-forward config
- permutation config
- cost model config
- result summary
- verdict
- linked artifact paths

Rules:

- missing experiment record makes results unreproducible
- repeated trials on the same strategy can trigger overfit warnings
- best candidates without experiment records should be rejected or capped at research-only

Storage for MVP:

```text
data/research/experiments.json
```

This is a local audit ledger only and does not authorize execution.
