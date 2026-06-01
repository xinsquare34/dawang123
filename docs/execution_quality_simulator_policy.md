# Execution Quality Simulator Policy

The Execution Quality Simulator tests local assumptions about fills, spread, slippage, and latency.

Scenarios include optimistic, conservative, spread-adjusted, volatility-adjusted, delayed fill, and stress slippage.

Rules:

- If only optimistic fills work, the strategy is fragile.
- If 1-bar delay turns the strategy negative, execution fragility is high.
- Stress scenarios are not live execution rehearsals.
- Results are research-only and do not authorize trading.
