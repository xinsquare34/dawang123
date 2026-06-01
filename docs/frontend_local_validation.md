# Frontend Local Validation

Hermes remains a local research, backtesting, paper, dry-run, testnet-ready, and manual-review-candidate system. The frontend must not connect to real exchanges, request API credentials, or submit real orders.

## Required Local Commands

Run these in a standard Node.js + npm environment:

```bash
node -v
npm -v
npm install
npm run build
npm run dev
```

## Current Codex Environment

The current Codex environment has Node.js but does not provide npm, pnpm, or yarn. Therefore this patch did not run `next dev` or `npm run build`.

Do not claim the frontend has started until `npm run dev` succeeds locally.

## Routes To Validate

- `/`
- `/data`
- `/strategy`
- `/backtest`
- `/hedge`
- `/scan`
- `/permutation`
- `/replay`
- `/risk`
- `/safety`
- `/live-plan`

Every route must keep the research boundary notice visible and must not show real exchange credential fields or real order controls.

Additional Phase 3 routes:

- `/research`
- `/tca`
- `/promotion`
- `/regime`

If `npm run build` fails locally, copy the full error output back into the research thread for repair. Do not assume a successful frontend build until the command completes successfully.
