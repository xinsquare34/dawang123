# Transaction Cost Analysis Policy

Short-term strategies are highly sensitive to transaction costs. Hermes TCA evaluates:

- fee paid
- rebate received
- effective fee
- spread cost
- slippage cost
- funding cost
- latency penalty estimate
- total cost
- net PnL after total cost
- cost as percent of gross PnL
- cost as percent of notional
- break-even cost
- cost fragility

Rules:

- if total cost consumes more than 50% of gross PnL, raise warning
- if net PnL after total cost is non-positive, reject
- if rebate dependency is high, reject for live candidacy
- if slippage sensitivity is fragile, mark cost fragility

TCA is research-only. It does not place orders.
