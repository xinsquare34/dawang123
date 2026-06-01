# Time Series Integrity Policy

Short-term quant research is sensitive to gaps, duplicate timestamps, ordering errors, and timestamp unit mistakes.

Hermes audits:

- expected interval by timeframe;
- detected interval;
- gap count;
- duplicate timestamps;
- out-of-order timestamps;
- timestamp unit;
- UTC millisecond normalization.

## Verdicts

- `pass`: clean series for the expected interval.
- `warning`: gaps, duplicates, unknown interval, or other non-blocking integrity issue.
- `reject`: out-of-order timestamps or unparseable timestamps.

Integrity warnings lower confidence and may lower promotion caps. They never create live execution permission.
