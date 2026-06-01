# Walk-forward Policy

Walk-forward validation tests whether a strategy remains stable when repeatedly trained and evaluated across rolling windows.

Inputs:

- OHLCV rows
- strategy id
- train window
- test window
- step size

Outputs:

- windows
- train metrics
- test metrics
- stability score
- degradation score
- verdict

Rules:

- if sample size is insufficient, verdict is `needs_more_data`
- if test performance clearly degrades versus train, verdict is `overfit`
- if multiple windows are unstable, verdict is `reject`
- otherwise the result may continue validation

Walk-forward validation does not authorize real trading. It is a local research gate only.
