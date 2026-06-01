# Local Build Troubleshooting Pack

Hermes cannot claim frontend build success until the user runs local npm verification.

## User Commands

```bash
node -v
npm -v
npm install
npm run typecheck
npm run build
npm run dev
```

## Error Triage

Use:

```bash
node scripts/classify-build-error.mjs --error-file /path/to/build_error.txt
```

The classifier gives safe next actions for npm missing, install failure, TypeScript failure, Next build failure, App Router errors, missing modules, CSS/Tailwind errors, and Node version mismatch.

## Forbidden Repair Pattern

Do not blindly upgrade framework dependencies, weaken TypeScript settings, or claim success without command output. The user should paste full command output for review.
