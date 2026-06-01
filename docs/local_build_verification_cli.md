# Local Build Verification CLI

Use `scripts/record-local-build-verification.mjs` after the user has actually run npm verification locally.

```bash
node scripts/record-local-build-verification.mjs \
  --npmInstall pass \
  --typecheck pass \
  --build pass \
  --devServer pass \
  --url http://localhost:3000
```

Failure example:

```bash
node scripts/record-local-build-verification.mjs \
  --npmInstall pass \
  --typecheck fail \
  --build not_run \
  --devServer not_run \
  --error "paste error summary here"
```

## Important Boundary

The CLI records a user-reported verification result. It does not run npm, typecheck, build, or dev server by itself.

Hermes must not claim frontend build success unless the user records successful local verification after running:

```bash
npm install
npm run typecheck
npm run build
npm run dev
```
