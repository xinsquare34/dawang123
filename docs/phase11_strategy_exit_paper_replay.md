# Phase 11 Strategy Exit Paper Replay

Hermes Phase 11 remains a local research, backtest, offline replay, paper simulation, and human review system.

It does not connect to real exchanges, download market data, store credentials, submit real orders, or provide investment advice.

This phase adds:
- Strategy Entry Lab for signal-only entry research.
- Exit Strategy Lab for stop, target, trailing, time, regime, and cost exits.
- Stoploss, takeprofit, trailing stop, and time stop matrices.
- Position Sizing Lab with virtual risk-budget checks.
- Fee/Rebate Scenario Matrix with mandatory no-rebate and 60 percent rebate cases.
- Fake Breakout Filter Lab.
- Strategy Candidate Ranking.
- Paper Replay Clock for bar-by-bar offline simulation.

Required next actions:
- User must provide real offline CSV plus meta.json before real validation.
- User must run local npm/typecheck/build/dev verification.
- No synthetic result may be represented as real market validation.
