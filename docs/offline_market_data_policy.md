# Offline Market Data Policy

Hermes supports local offline CSV imports only. It does not download data, connect to exchanges, or verify source authenticity automatically.

Supported schemas:

- generic OHLCV
- Binance-style OHLCV
- extended OHLCV with quote volume/trades/taker fields
- future order book placeholder

Required fields:

```text
timestamp,open,high,low,close,volume
```

Rules:

- source label must be user-provided or marked unknown
- missing symbol/timeframe may be manually filled
- data smaller than 2000 rows is marked sample-too-small for short-term validation
- synthetic data must not be represented as real exchange data
- imported offline historical data still does not authorize live trading
