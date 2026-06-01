import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface LegMismatchEvent {
  eventId: string;
  replayId: string;
  datasetVersionId: string;
  timestamp: number;
  type: "missing_long" | "missing_short" | "long_delay" | "short_delay" | "partial_mismatch" | "hedge_break" | "emergency_close_simulated";
  severity: "low" | "medium" | "high" | "critical";
  estimatedCost: number;
  actionTaken: "observe" | "rebalance_simulated" | "close_both_simulated" | "blocked";
  notes: string;
}

export interface LegMismatchEventArtifact {
  replayId: string;
  datasetVersionId: string;
  path: string;
  eventCount: number;
  criticalCount: number;
  highCount: number;
  totalEstimatedCost: number;
  verdict: "pass" | "warning" | "blocked";
}

export function saveLegMismatchEvents(input: { replayId: string; datasetVersionId: string; events: LegMismatchEvent[]; root?: string }): LegMismatchEventArtifact {
  const root = input.root ?? "k线数据分析/dual_account_replays/mismatch_events";
  const path = join(root, `${input.replayId}_mismatch_events.json`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(input.events, null, 2)}\n`);
  return summarizeLegMismatchEvents({ replayId: input.replayId, datasetVersionId: input.datasetVersionId, path, events: input.events });
}

export function loadLegMismatchEvents(path: string): LegMismatchEvent[] {
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, "utf8")) as LegMismatchEvent[];
}

export function summarizeLegMismatchEvents(input: { replayId: string; datasetVersionId: string; path: string; events: LegMismatchEvent[] }): LegMismatchEventArtifact {
  const criticalCount = input.events.filter((event) => event.severity === "critical").length;
  const highCount = input.events.filter((event) => event.severity === "high").length;
  return {
    replayId: input.replayId,
    datasetVersionId: input.datasetVersionId,
    path: input.path,
    eventCount: input.events.length,
    criticalCount,
    highCount,
    totalEstimatedCost: input.events.reduce((sum, event) => sum + event.estimatedCost, 0),
    verdict: criticalCount > 0 ? "blocked" : highCount > 0 ? "warning" : "pass"
  };
}
