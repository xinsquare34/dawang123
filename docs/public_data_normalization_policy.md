# Public Data Normalization Policy

Public Kline CSV files are normalized into Hermes OHLCV CSV format:

```text
timestamp,open,high,low,close,volume
```

Normalized CSV/meta files must be written under `k线数据分析/normalized/user_offline/`. The metadata must label the source as public historical data and must not contain credential material.
