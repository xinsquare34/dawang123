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

See [docs/README.md](docs/README.md) for architecture and safety details.
See [docs/phase2_local_validation.md](docs/phase2_local_validation.md) for Phase 2 local validation details.
See [docs/phase3_institutional_research_validation.md](docs/phase3_institutional_research_validation.md) for Phase 3 institutional research validation details.

## Local Startup

Check local runtime:

```bash
node -v
npm -v
```

Install and start in a standard Node.js + npm environment:

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

Test core research/audit logic:

```bash
node --test tests/*.test.ts
```

If `npm` is not available, install standard Node.js LTS with npm, enable Corepack and use `pnpm`, or install another reviewed package manager. Do not assume the UI has started until `npm run dev` or an equivalent reviewed command succeeds.

Codex 当前环境未提供 npm/pnpm/yarn，因此本轮未启动 next dev。用户本地需安装 Node.js + npm 后执行 npm install && npm run dev。

## Sample Data

`data/sample_ohlcv.csv` is synthetic sample data for audit and local backtesting. It is not real exchange data and must not be represented as real market history.
