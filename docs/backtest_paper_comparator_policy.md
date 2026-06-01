# Backtest vs Paper Comparator Policy

The comparator checks whether paper simulation aligns with backtest expectations.

Rules:

- Fewer than 30 paper trades is insufficient.
- Higher paper slippage suggests execution model revision.
- Lower paper win rate suggests decay or overfit investigation.
- The comparator does not output buy/sell advice.
