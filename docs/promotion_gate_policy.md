# Promotion Gate Policy

Hermes uses institutional promotion levels:

- `L0_REJECTED`
- `L1_RESEARCH_ONLY`
- `L2_BACKTEST_PASS`
- `L3_WALK_FORWARD_PASS`
- `L4_COST_STRESS_PASS`
- `L5_PAPER_CANDIDATE`
- `L6_MANUAL_REVIEW_CANDIDATE`
- `L7_LIVE_PROHIBITED_IN_MVP`

Important: `L7_LIVE_PROHIBITED_IN_MVP` is not a live permission. It explicitly documents that MVP live execution is prohibited.

Rules:

- safety violation returns L0
- self-trade path returns L0
- missing experiment record caps at L1
- rebate dependency caps at low levels
- synthetic-only data cannot promote to paper candidate as a real-market claim
- manual review candidate remains plan-only

The promotion gate is local research governance and does not authorize real execution.
