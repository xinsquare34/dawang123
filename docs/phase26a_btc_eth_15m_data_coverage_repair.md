# Phase 26-A BTC/ETH 15m Multi-Month Data Coverage Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 26-A repairs data coverage before any v4.1 strategy changes. It does not modify strategy logic, does not connect to an exchange account, does not use credentials, and does not submit orders.

## Scope

- Primary symbols: BTCUSDT and ETHUSDT.
- Primary timeframe: 15m.
- Diagnostic timeframe: 5m.
- Target initial coverage: 2025-11 through 2026-04.
- Workspace: `k线数据分析/`.

## Required Outputs

- Missing month download plan.
- Public file download commands.
- Normalization command.
- Dataset catalog refresh.
- Coverage matrix refresh.
- Dataset version locks.
- Overlap / duplicate / gap audit.
- Workspace index refresh.
- Phase 26-A dossier.

## Gate

The next step, v4.1 anti-churn/no-rebate repair, is allowed only after BTCUSDT/ETHUSDT 15m target coverage is present, normalized, version locked, and not rejected by overlap audit.

## Safety Boundary

This phase uses public historical files only. It does not log in, does not use API keys, does not access accounts, does not submit orders, and does not authorize testnet or live execution.
