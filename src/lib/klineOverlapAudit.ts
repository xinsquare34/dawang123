import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { inferTimeframeInterval, normalizeTimestampToMs } from "./timeSeriesIntegrity.ts";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import type { KlineDatasetVersionLock } from "./klineDatasetVersionLock.ts";

export interface KlineOverlapAuditReport {
  datasetVersionId: string;
  duplicateTimestampCount: number;
  overlappingMonthCount: number;
  gapCount: number;
  outOfOrderCount: number;
  verdict: "pass" | "warning" | "reject";
  warnings: string[];
}

export function auditKlineOverlap(lock: KlineDatasetVersionLock): KlineOverlapAuditReport {
  const csv = readFileSync(lock.normalizedCsvPath, "utf8");
  const rows = csv.trim().split(/\r?\n/).slice(1).map((line) => {
    const [timestamp] = line.split(",");
    return { timestamp: normalizeTimestampToMs(timestamp ?? "") };
  });
  const seen = new Set<number>();
  let duplicateTimestampCount = 0;
  let outOfOrderCount = 0;
  let gapCount = 0;
  let unparseableTimestampCount = 0;
  const expected = inferTimeframeInterval(lock.timeframe);
  let previous: number | null = null;
  for (const row of rows) {
    if (row.timestamp === null) {
      unparseableTimestampCount += 1;
      continue;
    }
    if (seen.has(row.timestamp)) duplicateTimestampCount += 1;
    seen.add(row.timestamp);
    if (previous !== null) {
      if (row.timestamp < previous) outOfOrderCount += 1;
      if (expected && row.timestamp - previous > expected * 1.5) gapCount += 1;
    }
    previous = row.timestamp;
  }
  const overlappingMonthCount = lock.months.length - new Set(lock.months).size;
  const warnings = [
    ...(duplicateTimestampCount > 0 ? ["duplicate_timestamps"] : []),
    ...(overlappingMonthCount > 0 ? ["overlapping_months"] : []),
    ...(gapCount > 0 ? ["timestamp_gaps"] : []),
    ...(outOfOrderCount > 0 ? ["out_of_order"] : []),
    ...(unparseableTimestampCount > 0 ? ["timestamp_unit_unparseable"] : [])
  ];
  return {
    datasetVersionId: lock.datasetVersionId,
    duplicateTimestampCount,
    overlappingMonthCount,
    gapCount,
    outOfOrderCount,
    verdict: outOfOrderCount > 0 || unparseableTimestampCount > 0 ? "reject" : warnings.length > 0 ? "warning" : "pass",
    warnings
  };
}

export function saveKlineOverlapAudit(reports: KlineOverlapAuditReport[], projectRoot = "."): string {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_overlap_audit.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ generatedAt: new Date().toISOString(), reports }, null, 2)}\n`);
  return path;
}
