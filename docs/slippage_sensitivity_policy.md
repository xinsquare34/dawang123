# Slippage Sensitivity Policy

Slippage sensitivity checks whether a strategy survives realistic execution friction.

Default scenarios:

- 0.00%
- 0.02%
- 0.05%
- 0.08%
- 0.10%
- 0.15%

Outputs:

- scenario results
- break-even slippage
- slippage fragility score
- verdict

If a small slippage increase turns a strategy negative, the strategy is marked `fragile`. A fragile result cannot be treated as a paper simulation candidate without more validation.

This module remains local-only and does not execute orders.
