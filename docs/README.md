# Hermes Short-Term Hedge Quant System

Hermes Short-Term Hedge Quant System is a research, backtesting, and paper simulation system.

It does not:
- connect to real exchanges in MVP
- read API keys
- submit real orders
- support self-trading
- support wash trading
- support rebate farming
- provide financial advice

It does:
- simulate virtual long/short accounts
- model fees and rebates
- reject rebate-dependent strategies
- backtest short-term strategies
- evaluate hedge effectiveness
- calculate live readiness score
- generate manual live test plans without execution

## Project Scope

Hermes is a local short-term crypto quant research and strategy review system. It is designed to answer whether a simulated strategy keeps an edge after fees, 60% fee rebate, slippage, funding, drawdown, sample-size, overfit, and permutation-test checks.

The MVP is limited to local CSV, mock data, offline backtesting, paper replay, dry-run style simulation, testnet-ready planning, and manual review candidates. There is no exchange connector and no real execution path.

`data/sample_ohlcv.csv` is synthetic sample data. It is designed to cover trend, range, breakout-style movement, and pullback behavior for local audit tests. It is not real exchange data.

## Safety Boundary

The fixed safety flags live in `src/lib/safety.ts`:

```ts
canCallExchangeNow = false
canSubmitOrderNow = false
canUseRealApiKeyNow = false
canSelfTradeNow = false
canWashTradeNow = false
canFarmRebateNow = false
canReleaseToLiveNow = false
canAutoTradeNow = false
noRealOrders = true
noExchangeCalls = true
manualReviewRequired = true
testnetOnly = true
researchOnlyDefault = true
```

If a dangerous flag is changed, `validateSafetyBoundary` returns:

```text
SYSTEM BLOCKED
SAFETY BOUNDARY VIOLATION
```

## Local Commands

This workspace currently has Node.js but no package manager installed. Core tests use Node's built-in test runner and TypeScript type stripping:

```bash
node --test tests/*.test.ts
```

When `npm`, `pnpm`, or `yarn` is available, the UI can be run after installing dependencies:

```bash
npm install
npm run typecheck
npm run build
npm run dev
```

Codex 当前环境未提供 npm/pnpm/yarn，因此本轮未启动 next dev。用户本地需安装 Node.js + npm 后执行 npm install && npm run dev。

Phase 4 frontend build readiness instructions are documented in `docs/frontend_build_readiness.md`.

## Architecture

The system is divided into the requested layers:

- Data Layer: `dataQuality.ts`, local CSV, mock OHLCV
- Indicator Layer: `indicators.ts`
- Market Regime Layer: `regime.ts`
- Strategy Layer: `src/lib/strategies/*`
- Hedge Simulation Layer: `virtualAccounts.ts`, `hedgeBook.ts`
- Fee/Rebate/Cost Layer: `feeRebateModel.ts`, `slippageModel.ts`, `fundingModel.ts`
- Backtest Layer: `backtest.ts`
- Validation Layer: `validation.ts`, `parameterScan.ts`, `permutation.ts`
- Paper Replay Layer: trade journal output in `PerformanceReport`
- Risk & Safety Layer: `risk.ts`, `safety.ts`, `liveReadiness.ts`
- UI Layer: `src/app/*`
- Audit & Logs Layer: report objects, safety verdicts, multiple-testing ledger

## Validation Questions

The first version is designed to answer:

- whether a short-term strategy has positive expectancy
- whether it remains profitable after fees
- whether 60% rebate only makes results appear positive
- whether no-rebate PnL remains positive
- whether slippage and funding erase the edge
- whether virtual A/B hedge reduces net exposure
- whether results depend on excessive trade count
- whether rebate dependency is high
- whether out-of-sample and walk-forward validation are stable
- whether permutation test significance is acceptable
- whether any safety red line is touched
