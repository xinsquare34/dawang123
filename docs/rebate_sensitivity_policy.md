# Rebate Sensitivity Policy

Rebate sensitivity checks whether a strategy depends on fee rebates to appear profitable.

Default rebate rates:

- 0%
- 20%
- 40%
- 60%
- 80%

Outputs:

- with-rebate result curve
- without-rebate result
- rebate break-even point
- rebate dependency curve
- verdict

If a strategy is profitable only at 60% rebate or above, it is marked `rebate_dependent_reject`.

Rebate is treated as cost reduction only. It is not alpha, not guaranteed profit, and not a reason to generate volume.
