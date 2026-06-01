# Phase 13 Real Data Activation Runbook

Hermes remains a local research, backtest, paper replay, dry-run, testnet-ready, and human-review-candidate system. It does not connect to exchanges, does not store credential material, does not submit real orders, and does not provide investment advice.

## Step A: Local Environment

```bash
cd /Users/XinXin/Desktop/xinxin123
node -v
npm -v
```

If `npm` exists, run:

```bash
npm install
npm run typecheck
npm run build
npm run dev
```

Then record the user-local result:

```bash
node scripts/record-local-build-verification.mjs \
  --npmInstall pass \
  --typecheck pass \
  --build pass \
  --devServer pass \
  --url http://localhost:3000
```

If `npm` does not exist, stop build verification. Install a standard Node.js LTS distribution with npm, or use `nvm` to install Node LTS. Do not claim build success until the commands actually pass on the user machine.

## Step B: Prepare Real Offline CSV

Recommended paths:

```text
data/user_offline/BTCUSDT_5m_user_offline.csv
data/user_offline/BTCUSDT_5m_user_offline.meta.json
```

CSV columns must include:

```text
timestamp,open,high,low,close,volume
```

Required metadata:

```json
{
  "sourceLabel": "user_offline_export",
  "exchangeLabel": "user_provided_exchange_name",
  "symbol": "BTCUSDT",
  "timeframe": "5m",
  "sourceType": "user_offline",
  "exportedAt": "2026-05-22T00:00:00.000Z",
  "timezone": "UTC",
  "notes": "User-provided offline historical OHLCV. No API key stored."
}
```

## Step C: Normalize Local CSV

```bash
node scripts/prepare-user-offline-data.mjs \
  --input ~/Downloads/BTCUSDT_5m.csv \
  --symbol BTCUSDT \
  --timeframe 5m \
  --exchange user_provided_exchange_name \
  --out data/user_offline/ \
  --preview-rows 5
```

## Step D: Check Catalog And Audit

```bash
node scripts/audit-research.mjs
```

## Step E: Single Strategy Lab

```bash
node scripts/run-single-strategy-lab.mjs \
  --csv data/user_offline/BTCUSDT_5m_user_offline.csv \
  --meta data/user_offline/BTCUSDT_5m_user_offline.meta.json \
  --strategy-family trend_momentum \
  --strategy-version trend_momentum_v1 \
  --out data/research/strategy_lab_runs/
```

## Step F: Batch Strategy Lab

```bash
node scripts/run-batch-strategy-lab.mjs \
  --input-dir data/user_offline/ \
  --strategy-family trend_momentum \
  --strategy-version trend_momentum_v1 \
  --out data/research/strategy_lab_runs/
```

## Step G: Final Audit

```bash
node scripts/audit-safety.mjs
node scripts/audit-research.mjs
```

Offline Strategy Lab output is not a recommendation. Paper replay is not live. Candidate ranking is not advice. The 60% rebate scenario is a cost model input, not alpha.
