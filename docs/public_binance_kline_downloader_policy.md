# Public Binance Kline Downloader Policy

The Binance public Kline downloader targets `https://data.binance.vision` monthly public Kline ZIP files. It saves raw files under `k线数据分析/raw_downloads/binance/`, extracts under `k线数据分析/extracted/binance/`, and writes download manifests under `k线数据分析/manifests/download_manifests/`.

It does not log in, does not use credential material, does not read account data, and does not submit orders.
