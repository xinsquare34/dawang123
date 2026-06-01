# Strategy Robustness Score Policy

Strategy robustness score is an institutional research score. It is not a trading signal and not investment advice.

## Components

- data coverage;
- cross dataset score;
- cross regime score;
- multi timeframe score;
- cost robustness;
- rebate independence;
- drawdown control;
- reproducibility;
- safety.

## Caps

- No real offline data cannot exceed `needs_more_data`.
- Synthetic-only evidence cannot exceed `research_only`.
- High rebate dependency is rejected or capped.
- Safety failure is rejected.
- Cost fragility cannot become a paper candidate.

MVP live execution remains prohibited.
