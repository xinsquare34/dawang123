# Build Failure Triage

Hermes local build validation is user-side. Codex must not claim success unless commands actually pass.

## 1. npm command not found

- Symptom: `command not found: npm`.
- Possible cause: incomplete Node installation or PATH issue.
- Send Codex: `node -v`, `which node`, `which npm`, shell PATH.
- Avoid: random global installers or unrelated package managers without review.

## 2. npm install dependency failure

- Symptom: registry, lock, peer, or permission errors.
- Possible cause: network restriction, corrupted cache, incompatible Node.
- Send Codex: full `npm install` output and npm version.
- Avoid: deleting project files or bypassing package integrity.

## 3. TypeScript type error

- Symptom: `npm run typecheck` fails.
- Possible cause: strict optional types, missing imports, invalid props.
- Send Codex: full TypeScript error block with file and line.
- Avoid: disabling strict mode to hide errors.

## 4. Next.js App Router import error

- Symptom: module not found or route compile failure.
- Possible cause: wrong relative import or missing route file.
- Send Codex: failing import path and route.
- Avoid: moving files without updating tests.

## 5. React client/server component error

- Symptom: server/client boundary warning.
- Possible cause: browser-only API in server component.
- Send Codex: stack trace and component file.
- Avoid: blanket `"use client"` without understanding impact.

## 6. Tailwind config issue

- Symptom: CSS build failure or missing classes.
- Possible cause: config/content path mismatch.
- Send Codex: Tailwind config and build output.
- Avoid: replacing the design system.

## 7. missing module error

- Symptom: dependency import cannot resolve.
- Possible cause: npm install not run or dependency missing.
- Send Codex: import name and package.json.
- Avoid: adding unreviewed dependencies.

## 8. package lock mismatch

- Symptom: install resolves unexpected versions.
- Possible cause: absent or stale lockfile.
- Send Codex: lockfile status and install output.
- Avoid: force-updating dependencies without audit.

## 9. Node version incompatible

- Symptom: engine or syntax errors.
- Possible cause: Node version not supported by dependency set.
- Send Codex: `node -v`, `npm -v`, build output.
- Avoid: downgrading blindly without recording the version.

All failures are build validation issues only. They do not authorize exchange connectivity or live execution.

## Phase 11 Reporting Rule

Build failures should be classified with `scripts/classify-build-error.mjs` when the user provides an error log. Hermes should record the result through `scripts/record-local-build-verification.mjs`; it must not silently mark build, typecheck, or dev server as passing.

Unsafe default actions remain prohibited: no blind dependency upgrades, no deletion of lock files as the first response, and no claims that local build verification passed unless the user actually ran and recorded it.
