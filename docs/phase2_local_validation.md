# Phase 2 Local Validation

Phase 2 upgrades Hermes from a single synthetic sample audit to a multi-dataset local validation system.

## Added Local Validation Scope

- multiple synthetic CSV fixtures in `data/fixtures/`
- DatasetRegistry with data quality scores
- walk-forward validation
- block permutation for time-series structure
- slippage sensitivity
- rebate sensitivity
- batch judgment across datasets, strategies, and parameter sets
- paper replay series for frontend visualization
- expanded Strategy Judgment Report sections

## Important Boundary

Hermes still does not:

- connect to real exchanges
- read or write API keys
- submit real orders
- support automatic trading
- support self-trading
- support wash trading
- support rebate farming

Synthetic data is not proof of real market profitability. It is only a deterministic local validation fixture. Real market validation requires future offline historical data import and separate review.

All outputs are research artifacts and do not constitute investment advice.

## Test Command

```bash
node --test tests/*.test.ts
```

Phase 2 target: at least 60 tests, all passing.
