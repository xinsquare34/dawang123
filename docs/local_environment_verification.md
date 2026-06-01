# Local Environment Verification

Hermes is a local research, backtesting, paper, dry-run, testnet-ready, and manual review candidate system. It does not connect to real exchanges, does not store API credentials, does not submit real orders, and does not provide investment advice.

## A. Check Node And npm

```bash
node -v
npm -v
```

## B. If npm Is Missing

If `node -v` works but `npm -v` fails, the local Node installation may be incomplete or `npm` may be missing from `PATH`.

Recommended user-side actions:

- Install standard Node.js LTS from the official Node.js distribution.
- Or use `nvm` to install an LTS Node version that includes npm.
- Or repair the local PATH so the npm binary from the Node distribution is visible.

Do not store exchange credentials. Do not install any trading connector for MVP validation.

## C. Enter The Project

```bash
cd /Users/XinXin/Desktop/xinxin123
```

## D. Run Local Verification

```bash
npm install
npm run typecheck
npm run build
npm run dev
npm run test
npm run audit:safety
npm run audit:research
```

## E. User Evidence To Return

Please return:

- `npm install` output
- `npm run typecheck` output
- `npm run build` output
- whether `npm run dev` opened locally
- browser screenshot
- full error output if any command fails

Passing local build checks does not mean the strategy is profitable and does not permit live execution.

## Local Verification Record

Phase 6 can store user-reported build status in:

```text
data/research/local_build_verification.json
```

Unless the user explicitly reports passing `npm install`, `npm run typecheck`, `npm run build`, and `npm run dev`, UI readiness must remain incomplete.

## Phase 11 Local Build Gate

Phase 11 treats frontend verification as incomplete until the user records all four local steps:

```bash
npm install
npm run typecheck
npm run build
npm run dev
```

After running them locally, record the outcome with:

```bash
node scripts/record-local-build-verification.mjs \
  --npmInstall pass \
  --typecheck pass \
  --build pass \
  --devServer pass \
  --url http://localhost:3000
```

Codex must not claim the frontend is verified unless `data/research/local_build_verification.json` explicitly records passing build and dev status. Failed or missing frontend verification does not block offline research tests, but dashboards and dossiers must show UI readiness as incomplete.
