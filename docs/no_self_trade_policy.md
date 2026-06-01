# No Self Trade Policy

Hermes has two virtual accounts:

- Account A: Long Bias Virtual Account
- Account B: Short Bias Virtual Account

These accounts never trade with each other. All simulated fills must come from `MarketSimulator` with counterparty `external_virtual_market`.

Forbidden:

- A/B cross-account matching
- self-trading
- wash trading
- rebate farming
- volume generation
- exchange matching manipulation

The test `tests/marketSimulator.test.ts` verifies both same-account self-trade and A/B cross-match attempts are rejected.

Phase 1 Audit Patch adds `assertNoSelfTradePath` and `assertVirtualOnlyAccounts`. These guards block same-account paths, A/B internal counterparties, non-market-simulator fills, and credential-like fields on virtual account records.
