# Phase 24 Live Readiness Audit Design

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 24 is a design-only audit plan for a possible future live-readiness review. It does not connect to any exchange, does not store credentials, does not submit orders, and does not approve live execution.

## API Key Vault Policy

Credential material is not implemented and is not allowed in the repository, logs, dossiers, prompts, or local plaintext files. A future pilot would require a separately approved external vault, rotation plan, revocation plan, and manual operator checklist.

## Credential Isolation

Credential handling remains disabled. Environment reads and disk writes are not allowed in the current phase. Any future design must isolate runtime permissions from research code and must keep credential material outside the project tree.

## Read-Only Key / Trade Key Separation

Read-only permission must be reviewed before any trading permission is considered. Trading permission must use a separate credential, remain disabled by default, and require manual review. Withdrawal permission is forbidden.

## Withdrawal Disabled Verification

No key exists in the current phase, so withdrawal-disabled status cannot be verified from an account. A future review would require explicit evidence that withdrawal permission is disabled and impossible for the selected credential.

## Account Whitelist

Any future pilot must use explicitly approved account labels only. Actual exchange account identifiers are not stored in this phase. Default deny is mandatory.

## Symbol Whitelist

Only BTCUSDT and ETHUSDT are included in the current future-pilot design. All other symbols are default-deny until reviewed.

## Notional Hard Cap

The future pilot design caps max pilot notional at 500 USD and max single HedgeCycle notional at 50 USD. A cap breach must engage the kill switch.

## Daily Loss Hard Cap

The future pilot design caps daily loss at 0.25% or 25 USD, whichever trips first. A breach must halt the plan.

## Kill Switch

The kill switch is required, engaged by default, manually disarmed only, and independent from strategy code.

## Manual Confirmation

Manual confirmation is mandatory. Code scores, research metrics, or paper replay results cannot enable live execution.

## Order Audit Trail

The audit trail must be append-only and hash-chained. It must record operator, environment, account label, symbol, HedgeCycle, risk gate verdict, manual confirmation, kill switch state, cap checks, decision, reason, previous hash, and event hash. Credential fields are forbidden.

## Live Shadow Mode

Live shadow mode is required before any pilot. Shadow mode records intended decisions and risk checks only. It does not submit orders.

## Minimum Capital Pilot

Current authorized capital is 0 USD. A future pilot would require separate approval and is capped at 100 USD by design.

## Rollback Plan

Rollback must engage the kill switch, disable future enablement, freeze the strategy candidate, write an incident report, and require post-rollback human review.

## Current Conclusion

Hermes remains research-only. This document does not authorize API connection, account access, credential storage, order placement, automated execution, testnet connection, or mainnet operation.
