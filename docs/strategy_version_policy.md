# Strategy Version Policy

Every strategy must have a version. Strategy logic and parameter schema changes must be hashable and reviewable.

StrategyVersion fields include:

- strategy id
- strategy name
- version
- logic hash
- parameter schema hash
- allowed regimes
- blocked regimes
- risk rules
- status
- change log

Rules:

- backtests must bind to a strategy version
- parameter scans must bind to a strategy version
- reports must display strategy version
- logic changes without version changes raise warnings
- missing strategy versions produce invalid research records

Storage for MVP:

```text
data/research/strategy_versions.json
```
