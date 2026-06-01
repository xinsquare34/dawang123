# Phase 20 Dual-Account Hedge Research Pass Repair

Research / Backtest / Paper / Testnet-ready / No Live Execution

Phase 20 only repairs Research Pass. It does not expand SOL/1h, does not connect to an exchange, does not use API keys, does not submit orders, and does not enable testnet or live execution.

The repair changes the main research lens to BTCUSDT/ETHUSDT 15m-first. BTCUSDT/ETHUSDT 5m remains diagnostic-only because Phase 19 showed high noise risk. A simulated HedgeCycle can only be produced after anti-churn, no-rebate edge expansion, failed-breakout full no-trade, and HedgeCycle exit v4 checks.

Research outputs are stored under `k线数据分析/`, including Phase 20 replay artifacts, no-trade audit, churn report, re-audit indexes, and the Phase 20 dossier.

Current promotion remains bounded by dual-account HedgeCycle accounting. Single-leg metrics are diagnostic only. 60% rebate is still a cost scenario, not alpha.
