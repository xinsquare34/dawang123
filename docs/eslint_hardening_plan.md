# ESLint Hardening Plan

Current status: Hermes uses a placeholder lint script. This avoids introducing unreviewed dependencies in the current environment where npm is unavailable.

## Next Step

After user-side npm is working, introduce ESLint deliberately with a lockfile and documented rules.

## Recommended Rules

- no explicit `any`
- no floating promises
- no unused variables
- restricted imports for live trading modules
- no secrets or credential-shaped config
- no raw exchange calls
- no unsafe eval-like execution

## CI Execution

Future CI should run:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:safety
npm run audit:research
```

## Safety Boundary

Lint hardening must reinforce research-only behavior. It must not add real exchange connectors, credential readers, or order submission code.
