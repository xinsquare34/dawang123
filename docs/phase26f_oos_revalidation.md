# Phase 26-F OOS / Walk-Forward Revalidation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Objective

Phase 26-F revalidates v4.3 after the Phase 26-E OOS opportunity repair. It determines whether the system may proceed to offline expanded dual-account paper replay.

## Validation Scope

- Train months: 2025-11, 2025-12, 2026-01.
- Test months: 2026-02, 2026-03, 2026-04.
- Rolling walk-forward windows.
- No-trade selection-bias audit.
- Profit-factor loss denominator audit.
- No-rebate survival, rebate dependency, and churn checks.

## Gate

The phase can allow Phase 27 only when OOS cycles exist, test no-rebate net is positive, enough walk-forward windows pass, no-trade is not overfiltered, rebate dependency is not high, and churn is not high. A missing loss denominator may limit the result to observe-only.

## Safety Boundary

This phase is offline research only. It does not connect to an exchange, does not use API keys, does not submit orders, and does not authorize testnet or live execution.
