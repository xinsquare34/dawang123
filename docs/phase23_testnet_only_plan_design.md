# Phase 23 Testnet-Only Plan Design

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Objective

Phase 23 defines a future testnet/sandbox safety plan. It is design-only. It does not connect to testnet, does not connect to mainnet, does not store credentials, and does not submit orders.

## Architecture

The future architecture requires:

- manual enable console
- permission audit checklist
- risk cap evaluator
- append-only audit logger
- kill switch controller specification
- no-mainnet guard specification

## API Key Isolation

Current phase:

- credential storage is forbidden
- reading credentials from environment is forbidden
- writing credentials to disk is forbidden
- no key material may appear in repository files, logs, reports, or prompts

Future work, if separately approved, must use an isolated local secret vault and start with read-only permission review.

## Read-Only vs Trading Permission

Read-only permission must be reviewed before any trading permission design. Trading permission remains disabled by default and cannot be enabled by code score.

## Kill Switch

The kill switch is required and engaged by default. Manual disarm is required. Triggers include virtual loss cap breach, order count cap breach, symbol whitelist violation, notional cap breach, turnover cap breach, audit logger failure, and manual reviewer stop.

## Caps

- max daily virtual loss: 0.5%
- max cycle virtual loss: 0.15%
- max orders per day: 20
- max orders per hour: 4
- symbols: BTCUSDT, ETHUSDT
- max virtual notional: 1000 USD
- max single-cycle virtual notional: 100 USD
- max virtual daily turnover: 3000 USD

## Audit Log

Audit logs must be append-only and include timestamp, actor, environment, manual enable id, symbol, HedgeCycle id, risk check result, kill switch state, permission mode, decision, reason, and artifact hash.

## Manual Review Gate

Human review is mandatory. A `needs_more_data` human review conclusion cannot unlock testnet connectivity.

## No Mainnet Enforcement

Mainnet is forbidden. Live execution is forbidden. Real orders are forbidden.

