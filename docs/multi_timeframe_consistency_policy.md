# Multi Timeframe Consistency Policy

Multi-timeframe consistency checks whether a strategy behaves coherently across 5m, 15m, 1h, and other user-provided timeframes.

## Rules

- If only one timeframe exists, verdict is `needs_more_data`.
- If 5m is positive while higher timeframes are negative, warning is required.
- If only very short timeframes work, high noise risk is flagged.
- Agreement across multiple timeframes improves robustness.

This is a research consistency check only.
