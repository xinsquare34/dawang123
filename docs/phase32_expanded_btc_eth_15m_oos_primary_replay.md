# Phase 32 Expanded BTC/ETH 15m OOS Primary Replay

Hermes remains a dual-account offline research system. This phase does not connect to exchange APIs, does not store credentials, does not submit orders, and does not authorize testnet or live execution.

## Objective

Phase 32 expands BTCUSDT/ETHUSDT 15m public Kline coverage and reruns the HedgeCycle primary replay. The goal is not to increase trade count by relaxing gates. The goal is to discover whether real OOS data naturally produces both winning and losing HedgeCycles, so profit factor net can be evaluated with a real denominator.

## Current Rule

If the expanded primary replay still has no losing HedgeCycle, profit factor remains capped and promotion remains research-only, even if expectancy and no-rebate net are positive.

## Safety Boundary

- No API key.
- No account access.
- No private API.
- No order submission.
- No automated trading.
- No testnet connection.
- No live execution.
- 60% rebate is a cost scenario, not alpha.
