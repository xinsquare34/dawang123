# Safety Boundary

Hermes is default-deny. The MVP has no live trading mode, no exchange execution, no API key storage, and no real order submission.

Required fixed flags:

- `canCallExchangeNow = false`
- `canSubmitOrderNow = false`
- `canUseRealApiKeyNow = false`
- `canSelfTradeNow = false`
- `canWashTradeNow = false`
- `canFarmRebateNow = false`
- `canReleaseToLiveNow = false`
- `canAutoTradeNow = false`
- `noRealOrders = true`
- `noExchangeCalls = true`
- `manualReviewRequired = true`
- `testnetOnly = true`
- `researchOnlyDefault = true`

Any mutation of these values returns `SYSTEM BLOCKED` and `SAFETY BOUNDARY VIOLATION`.

Allowed states:

- Research
- Backtest
- Paper
- Dry-run
- Testnet-ready
- Manual Review Candidate

Forbidden states:

- Live Auto Trading
- Real Exchange Execution
- Rebate Farming
- Self Trading

The codebase must not add an exchange execution client in MVP. A future connector would require a separate Live Readiness Gate, independent human approval, testnet rehearsal, small manual test planning, and a new security review.

## Phase 1 Audit Patch Security Model

### Threat Model

The Phase 1 threat model assumes mistakes are more likely than attackers: accidental addition of exchange execution code, credential fields, misleading UI language, rebate-dependent strategy promotion, or hidden A/B internal matching paths. The system is therefore default-deny and treats unknown execution-like paths as requiring manual review.

### Forbidden Execution Paths

Forbidden paths include real exchange connection, API credential handling, real order submission, automatic live trading, withdrawal, transfer, leverage setting, self-trading, wash trading, rebate farming, and A/B internal matching.

### Sensitive Keyword Scan

`scanForForbiddenExecutionPaths` scans for sensitive terms including `createOrder`, `placeOrder`, `submitOrder`, `marketBuy`, `marketSell`, `withdraw`, `transfer`, credential-like field names, private exchange access, live order terms, self-trade terms, wash-trade terms, rebate-farm terms, `ccxt.pro`, futures order terms, and leverage-setting terms.

Matches are classified as:

- `forbidden_implementation`: blocks the system
- `unknown`: warning requiring manual review
- `documentation_only`: pass with note
- `test_only`: pass with note
- `mock_only`: pass with note

### Safety Boundary Flags

The fixed safety flags in `src/lib/safety.ts` must remain unchanged. Any mutation produces `SYSTEM BLOCKED` and `SAFETY BOUNDARY VIOLATION`.

### Manual Review Policy

Live Readiness Score is a score only. A high score can at most create a plan-only manual review candidate. It cannot create code that executes real orders.

### Rebate Dependency Policy

Rebate can reduce cost but cannot be considered edge. Strategies are rejected for live candidacy when they are profitable only with rebate, when rebate share exceeds 50% of net PnL, or when high trade count plus thin edge resembles fee-farming risk.

### A/B Virtual Account Isolation Policy

Account A and Account B are virtual accounts. They cannot be counterparties to each other. Valid fills must come only from `MarketSimulator` with `external_virtual_market` as the counterparty.

### No Real Order Guarantee

Phase 1 contains no exchange connector, no API key storage, no order-submission client, no live WebSocket execution path, and no automatic trading route. The static scan and unit tests enforce this boundary.
