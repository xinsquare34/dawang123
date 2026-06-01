# Downloaded Dataset Manifest Policy

Every downloaded public dataset must have a manifest with source URL, source id, symbol, interval, period, raw hash, normalized hash, row count, provenance status, and safety boundary flags.

The flags `noApiKeyUsed`, `noAccountData`, and `noOrderData` must remain true. Manifest verification blocks hash mismatches or missing normalized files.
