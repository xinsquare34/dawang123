# Open Source Reference Policy

Hermes references architecture patterns only. It does not copy dangerous live execution logic.

## hftbacktest

Architecture lessons:

- tick replay
- full order book modeling
- feed/order latency
- queue position simulation
- fill probability
- slippage and market replay realism

Hermes absorption:

- `MarketSimulator`
- `SlippageEstimator`
- reserved fields for order book depth, spread, cancellation, and liquidity vacuum

## Freqtrade

Architecture lessons:

- dry-run
- backtesting
- strategy configuration
- Web UI
- trade journal
- risk metrics

Hermes excludes:

- live trading
- real exchange API keys
- remote trading commands
- real order execution

## vectorbt

Architecture lessons:

- parameter grid search
- multi-symbol scan
- performance matrix

Hermes adds:

- `MultipleTestingLedger`
- out-of-sample validation
- permutation test
- overfit risk gate

## PyBroker

Architecture lessons:

- feature pipeline
- walk-forward validation
- model signal evaluation
- calibration reports

Hermes MVP includes walk-forward validation structure and deterministic report outputs. ML execution is reserved for later research-only phases.

## NautilusTrader

Architecture lessons:

- event-driven separation
- order lifecycle modeling
- portfolio accounting
- risk engine
- backtest/live separation

Hermes uses this as a separation policy. MVP has no live transport and no exchange adapter.

## Phase 1 Audit Note

Open-source systems are used as architectural references only. Phase 1 does not import or implement live execution adapters from these projects. The project-level sensitive keyword scan is used to catch accidental introduction of real execution terms.
