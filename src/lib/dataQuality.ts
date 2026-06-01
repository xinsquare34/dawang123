import type { DataQualityReport, OHLCVBar } from "./types.ts";

export function normalizeBars(input: OHLCVBar[]): OHLCVBar[] {
  return [...input].sort((a, b) => a.timestamp - b.timestamp);
}

export function inferExpectedIntervalMs(bars: OHLCVBar[]): number | null {
  const sorted = normalizeBars(bars);
  const diffs: number[] = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (!previous || !current) continue;
    const diff = current.timestamp - previous.timestamp;
    if (diff > 0) diffs.push(diff);
  }
  if (diffs.length === 0) return null;
  const counts = new Map<number, number>();
  for (const diff of diffs) counts.set(diff, (counts.get(diff) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function validateOHLCVData(bars: OHLCVBar[], expectedIntervalMs = inferExpectedIntervalMs(bars)): DataQualityReport {
  const sorted = normalizeBars(bars);
  const seen = new Set<number>();
  let duplicateRows = 0;
  let abnormalPriceCount = 0;
  let zeroVolumeCount = 0;
  let timestampGapCount = 0;
  let missingRows = 0;

  for (let index = 0; index < sorted.length; index += 1) {
    const bar = sorted[index];
    if (!bar) continue;
    if (seen.has(bar.timestamp)) duplicateRows += 1;
    seen.add(bar.timestamp);

    const priceInvalid =
      bar.open <= 0 ||
      bar.high <= 0 ||
      bar.low <= 0 ||
      bar.close <= 0 ||
      bar.high < Math.max(bar.open, bar.close, bar.low) ||
      bar.low > Math.min(bar.open, bar.close, bar.high);
    if (priceInvalid) abnormalPriceCount += 1;
    if (bar.volume <= 0) zeroVolumeCount += 1;

    const previous = sorted[index - 1];
    if (expectedIntervalMs && previous) {
      const gap = bar.timestamp - previous.timestamp;
      if (gap > expectedIntervalMs * 1.5) {
        timestampGapCount += 1;
        missingRows += Math.max(0, Math.round(gap / expectedIntervalMs) - 1);
      }
    }
  }

  const rowCount = sorted.length;
  const penalty =
    duplicateRows * 6 +
    abnormalPriceCount * 8 +
    zeroVolumeCount * 4 +
    timestampGapCount * 6 +
    missingRows * 2;
  const rawScore = rowCount === 0 ? 0 : 100 - Math.min(100, (penalty / Math.max(1, rowCount)) * 100);
  const dataCompletenessScore = Math.max(0, Math.round(rawScore * 100) / 100);
  const verdict = dataCompletenessScore < 80 ? "reject" : dataCompletenessScore < 95 ? "warning" : "pass";

  return {
    rowCount,
    startTime: sorted[0]?.timestamp ?? null,
    endTime: sorted.at(-1)?.timestamp ?? null,
    missingRows,
    duplicateRows,
    abnormalPriceCount,
    zeroVolumeCount,
    timestampGapCount,
    dataCompletenessScore,
    verdict
  };
}

export function requireBacktestableData(report: DataQualityReport): "backtest_allowed" | "needs_more_data" {
  return report.dataCompletenessScore >= 80 && report.verdict !== "reject" ? "backtest_allowed" : "needs_more_data";
}
