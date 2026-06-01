# Real Offline Data Contract

Hermes can accept user-provided offline CSV files for research. It does not download data, does not connect to exchanges, does not read API keys, and does not submit orders.

## Supported Schemas

- `GENERIC_OHLCV`
- `BINANCE_KLINE_EXPORT`
- `EXCHANGE_EXTENDED_OHLCV`
- `ORDERBOOK_SNAPSHOT_PLACEHOLDER`

The order book placeholder is reserved for future offline research and is not valid input for current OHLCV backtests.

## Required Fields

- `timestamp`
- `open`
- `high`
- `low`
- `close`
- `volume`

## Optional Fields

- `symbol`
- `timeframe`
- `quoteVolume`
- `trades`
- `takerBuyBaseVolume`
- `takerBuyQuoteVolume`
- `exchange`
- `source`
- `timezone`

## Provenance

Real offline data must include a user-provided source label. If the source label is missing or unknown, the verdict is `needs_provenance`.

If exchange or source information is missing, the dataset cannot support L5 paper candidate status.

## Minimum History

- 1m: recommended minimum 10000 rows.
- 5m: recommended minimum 5000 rows.
- 15m: recommended minimum 3000 rows.
- Other timeframes: default minimum 2000 rows.

Rows below the threshold produce `insufficient_history`.

## Safety Statement

Offline data import is a research input only. Historical results do not represent future returns and do not authorize live execution.
