import type { OHLCVBar } from "./types.ts";

export type TimestampUnit = "seconds" | "milliseconds" | "microseconds" | "iso8601" | "unknown";

export interface TimeSeriesIntegrityReport {
  expectedIntervalMs: number;
  detectedIntervalMs: number | null;
  gapCount: number;
  duplicateTimestampCount: number;
  outOfOrderCount: number;
  timezoneAssumption: "UTC";
  startTime: number | null;
  endTime: number | null;
  rowCount: number;
  coverageDuration: number;
  gapExamples: string[];
  verdict: "pass" | "warning" | "reject";
}

export function inferTimeframeInterval(timeframe: string): number {
  const match = timeframe.match(/^(\d+)(m|h|d)$/);
  if (!match) return 0;
  const amount = Number(match[1]);
  const unit = match[2];
  if (unit === "m") return amount * 60_000;
  if (unit === "h") return amount * 3_600_000;
  return amount * 86_400_000;
}

export function detectTimestampUnit(timestamp: string | number): TimestampUnit {
  if (typeof timestamp === "string" && Number.isNaN(Number(timestamp)) && Number.isFinite(Date.parse(timestamp))) return "iso8601";
  const value = Number(timestamp);
  if (!Number.isFinite(value)) return "unknown";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000_000_000) return "microseconds";
  if (abs >= 1_000_000_000_000) return "milliseconds";
  if (abs >= 1_000_000_000) return "seconds";
  return "unknown";
}

export function normalizeTimestampToMs(timestamp: string | number): number | null {
  const unit = detectTimestampUnit(timestamp);
  if (unit === "iso8601") return Date.parse(String(timestamp));
  const value = Number(timestamp);
  if (!Number.isFinite(value)) return null;
  if (unit === "microseconds") return Math.floor(value / 1000);
  if (unit === "milliseconds") return value;
  if (unit === "seconds") return value * 1000;
  return null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

export function auditTimeSeriesIntegrity(rows: Pick<OHLCVBar, "timestamp">[], timeframe: string): TimeSeriesIntegrityReport {
  const expectedIntervalMs = inferTimeframeInterval(timeframe);
  const normalized = rows.map((row) => normalizeTimestampToMs(row.timestamp)).filter((value): value is number => value !== null);
  const gapExamples: string[] = [];
  if (normalized.length !== rows.length) {
    return {
      expectedIntervalMs,
      detectedIntervalMs: null,
      gapCount: 0,
      duplicateTimestampCount: 0,
      outOfOrderCount: 0,
      timezoneAssumption: "UTC",
      startTime: normalized[0] ?? null,
      endTime: normalized.at(-1) ?? null,
      rowCount: rows.length,
      coverageDuration: 0,
      gapExamples: ["timestamp_unit_unparseable"],
      verdict: "reject"
    };
  }

  let outOfOrderCount = 0;
  const duplicateTimestampCount = normalized.length - new Set(normalized).size;
  const deltas: number[] = [];
  for (let index = 1; index < normalized.length; index += 1) {
    const delta = normalized[index]! - normalized[index - 1]!;
    if (delta < 0) outOfOrderCount += 1;
    if (delta > 0) deltas.push(delta);
  }
  const detectedIntervalMs = median(deltas);
  let gapCount = 0;
  if (expectedIntervalMs > 0) {
    for (let index = 1; index < normalized.length; index += 1) {
      const delta = normalized[index]! - normalized[index - 1]!;
      if (delta > expectedIntervalMs * 1.5) {
        gapCount += 1;
        if (gapExamples.length < 5) gapExamples.push(`${normalized[index - 1]}->${normalized[index]}:${delta}`);
      }
    }
  }
  const startTime = normalized[0] ?? null;
  const endTime = normalized.at(-1) ?? null;
  const coverageDuration = startTime !== null && endTime !== null ? Math.max(0, endTime - startTime) : 0;
  const verdict = outOfOrderCount > 0 ? "reject" : duplicateTimestampCount > 0 || gapCount > 0 || expectedIntervalMs === 0 ? "warning" : "pass";
  return {
    expectedIntervalMs,
    detectedIntervalMs,
    gapCount,
    duplicateTimestampCount,
    outOfOrderCount,
    timezoneAssumption: "UTC",
    startTime,
    endTime,
    rowCount: rows.length,
    coverageDuration,
    gapExamples,
    verdict
  };
}
