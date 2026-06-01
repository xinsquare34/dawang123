# Phase 3 Institutional Research Validation

Phase 3 upgrades Hermes into a local institutional research validation pipeline. It remains a research, backtesting, paper simulation, dry-run, testnet-ready, and manual review candidate system.

It still does not:

- connect to real exchanges
- read or write API keys
- submit real orders
- run automatic trading
- support self-trading
- support wash trading
- support rebate farming
- claim synthetic or historical backtest results as real market profit

## Added Research Infrastructure

- Offline Market Data Adapter
- Market Regime Dataset Labeler
- Experiment Registry
- Strategy Version Registry
- Transaction Cost Analysis
- Advanced Cost Scenarios
- Portfolio Risk Constraints
- Research Artifact Store
- Institutional Strategy Promotion Gate
- Frontend Build Readiness docs and UI routes

## Research Boundary

Synthetic fixtures remain deterministic local test data. They are useful for testing the pipeline, not for proving profitability. Real market validation requires user-imported offline historical data and separate review.

All results are research artifacts and do not constitute investment advice.
