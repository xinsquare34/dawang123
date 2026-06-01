# Batch Real Dataset Trial Policy

Batch real dataset trials run `firstRealDatasetTrial` across ready user offline datasets.

## Rules

- No ready dataset means no execution.
- Each dataset failure is classified and preserved.
- A single dataset failure does not hide other results.
- Synthetic datasets are excluded.
- The batch runner does not connect to exchanges or read credential material.
- Batch reports are research artifacts only.

Command:

```bash
node scripts/run-batch-real-dataset-trials.mjs \
  --input-dir data/user_offline/ \
  --strategy trend_momentum_v1 \
  --out data/research/real_offline_trials/
```

Offline backtests do not imply future performance.
