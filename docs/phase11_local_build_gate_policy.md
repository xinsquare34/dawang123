# Phase 11 Local Build Gate Policy

Frontend build status is verified only when the user records local npm install, typecheck, build, and dev server results.

Codex must not claim frontend verification unless local_build_verification.json explicitly records pass.

Build and dev failures do not block research module tests, but UI readiness remains incomplete until verified by user report.
