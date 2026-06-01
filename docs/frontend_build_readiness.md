# Frontend Build Readiness

Hermes remains a local research, backtesting, paper, dry-run, testnet-ready, and manual review candidate system. It does not connect to real exchanges, does not read API keys, does not submit real orders, and does not provide financial advice.

## Current Codex Limitation

The current Codex environment does not provide npm, pnpm, or yarn. Therefore this patch cannot truthfully claim that `next build` or `next dev` has been executed here.

## User Local Validation Commands

Run these commands on a local machine with standard Node.js LTS and npm:

```bash
node -v
npm -v
npm install
npm run typecheck
npm run build
npm run dev
```

If any command fails, capture the full terminal output and feed it back into the audit thread.

## Required Scripts

`package.json` must expose:

- `dev`
- `build`
- `start`
- `test`
- `typecheck`
- `lint` or a documented future lint placeholder
- `audit:safety`
- `audit:research`

## Build Readiness Scope

This readiness pack checks route files, scripts, TypeScript configuration, and local validation instructions. It is not a substitute for a real user-side `npm install`, `npm run typecheck`, `npm run build`, and `npm run dev`.

## No Live Execution

Frontend validation is only UI readiness. It does not permit live trading, automatic trading, exchange connectivity, or any real account workflow.
