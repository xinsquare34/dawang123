# CI, Lint, and Typecheck Policy

Hermes should use a conservative CI policy before any broader use. This policy is documented now because the current Codex environment does not provide npm, pnpm, or yarn.

## Suggested CI Commands

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:safety
npm run audit:research
```

## Current Scripts

- `test`: `node --test tests/*.test.ts`
- `typecheck`: `tsc --noEmit`
- `build`: `next build`
- `lint`: placeholder until ESLint is installed intentionally
- `audit:safety`: safety scan
- `audit:research`: future manifest audit placeholder

## Dependency Policy

Do not add unreviewed dependencies just to make CI look complete. ESLint should be introduced deliberately with a lockfile and documented rules.

## Safety Boundary

CI must fail on safety boundary violations or forbidden execution paths. CI must not add exchange connectivity, API key handling, real order submission, automatic trading, self-trading, wash trading, or rebate farming.

## Research Limits

CI passing does not mean strategy profitability. Synthetic fixtures and historical offline data remain research inputs only and do not imply future returns.
