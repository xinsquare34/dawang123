# Phase 19 Dual-Account Strategy Redesign

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 18 reduced bad HedgeCycle volume but did not clear the main institutional blockers: negative HedgeCycle expectancy, profit factor below one, high rebate dependency, and failed-breakout regime rejection. Phase 19 therefore changes the strategy layer from repair-after-generation to default no-trade before HedgeCycle generation.

The v3 design uses a low-frequency high-edge regime selector. A simulated HedgeCycle can be created only after regime quality, no-rebate survival, minimum edge, failed-breakout hard blocking, churn control, exposure safety, and mismatch checks pass. No-trade and observe-only are valid research outcomes and are recorded in a no-trade audit so filtering cannot hide weak opportunities.

60% rebate remains a cost scenario only. Any candidate that survives only because of rebate is downgraded or blocked in research. Candidate ranking and promotion remain HedgeCycle-first; single-leg metrics remain diagnostic-only.

Phase 19 still does not connect to exchanges, does not use API keys, does not read accounts, does not place orders, and does not authorize automated execution. Any expanded paper replay decision is a research eligibility flag only, not live readiness.
