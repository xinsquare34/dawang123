# Kline Data Isolation Policy

Large Kline/OHLCV artifacts belong in `k线数据分析/`.

Files larger than 10MB with CSV, ZIP, or parquet extensions outside this workspace must be audited. Small compatibility pointers may remain under `data/user_offline/`, but the large normalized CSV should stay in `k线数据分析/normalized/user_offline/`.
