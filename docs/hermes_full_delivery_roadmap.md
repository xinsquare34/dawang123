# Hermes Full Delivery Roadmap

Research / Backtest / Paper / Testnet-ready / No Live Execution

This roadmap records the remaining delivery sequence for Hermes Dual-Account Hedge Quant System. It is not permission to connect to an exchange, store credentials, submit orders, or run live.

## 1. Strategy Layer

Deliver BTC/ETH 15m Relative Value Hedge v4 first. The strategy must use HedgeCycle primary accounting, relative strength, volatility-adjusted spread, rolling beta, dynamic hedge ratio, failed-breakout hard no-trade, no-rebate survival, anti-churn, HedgeCycle exit, and loss-tail attribution.

## 2. Data Layer

Expand BTC/ETH 15m public historical data inside `k线数据分析/` only. Every dataset requires manifest, sha256, version lock, quality report, overlap audit, and duplicate audit.

## 3. Paper Replay

Expanded dual-account paper replay must produce HedgeCycle journal, Account A and Account B diagnostics, combined equity, exposure series, mismatch events, no-trade audit, rebate dependency audit, churn audit, and eligibility gate.

## 4. Human Review

Human review must not approve live. Valid conclusions are approved for more research, needs more data, or rejected. The review must inspect rebate dependency, overfit risk, single-regime dependency, no-trade overfiltering, failed-breakout control, churn, and HedgeCycle PnL accounting.

## 5. Local Engineering Closure

The local environment must restore npm and run install, typecheck, build, and dev verification. Until then UI readiness remains incomplete.

## 6. Testnet-Only Dry Run

Only dry-run safety rehearsal is allowed: kill switch drill, manual enable ceremony mock, audit log hash-chain dry-run, cap breach simulator, shadow intent, and rollback drill.

## 7. Testnet Sandbox

Future only. It requires read-only credential review first, separate trade credential review later, vault isolation, asset-out permission disabled evidence, hard caps, and paper-vs-testnet comparison.

## 8. Live Readiness

Future only. It requires vault audit, account whitelist, symbol whitelist, hard caps, live shadow mode, minimum capital pilot design, incident response, and legal/tax/exchange-rule review.

## 9. Minimum-Capital Live Pilot

Future only. It must be manually enabled, tiny capital only, reviewed daily, and immediately downgraded if paper-vs-live behavior diverges.
