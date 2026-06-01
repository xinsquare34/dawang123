import type { PaperReplayResult } from "./paperReplayClock.ts";
import type { SignalRecord } from "./signalRegistry.ts";

export interface SignalRegistryBridgeReport {
  expectedSignalCount: number;
  recordedSignalCount: number;
  rejectedSignalCount: number;
  missingSignalCount: number;
  bySignalType: Record<string, number>;
  byRegime: Record<string, number>;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
}

function countBy(records: SignalRecord[], selector: (record: SignalRecord) => string): Record<string, number> {
  const summary: Record<string, number> = {};
  for (const record of records) summary[selector(record)] = (summary[selector(record)] ?? 0) + 1;
  return summary;
}

function hasForbiddenSignalFields(signal: SignalRecord): boolean {
  const keys = Object.keys(signal as unknown as Record<string, unknown>);
  return keys.some((key) => ["orderId", "exchangeOrderId"].includes(key));
}

export function validateSignalRegistryCoverage(input: { expectedSignals: SignalRecord[]; recordedSignals: SignalRecord[] }): SignalRegistryBridgeReport {
  const missingSignalCount = Math.max(0, input.expectedSignals.length - input.recordedSignals.length);
  const forbidden = input.recordedSignals.some(hasForbiddenSignalFields);
  const warnings = [
    ...(missingSignalCount > 0 ? ["missing_signal_records"] : []),
    ...(input.recordedSignals.length === 0 && input.expectedSignals.length > 0 ? ["no_recorded_signals"] : [])
  ];
  return {
    expectedSignalCount: input.expectedSignals.length,
    recordedSignalCount: input.recordedSignals.length,
    rejectedSignalCount: input.recordedSignals.filter((signal) => signal.finalAction === "reject").length,
    missingSignalCount,
    bySignalType: countBy(input.recordedSignals, (signal) => signal.signalType),
    byRegime: countBy(input.recordedSignals, (signal) => signal.regime),
    verdict: forbidden ? "blocked" : missingSignalCount > 0 ? "warning" : "pass",
    warnings
  };
}

export function bridgeEntrySignalsToRegistry(signals: SignalRecord[]): SignalRegistryBridgeReport {
  return validateSignalRegistryCoverage({ expectedSignals: signals, recordedSignals: signals });
}

export function bridgeReplaySignalsToRegistry(replay: PaperReplayResult): SignalRegistryBridgeReport {
  return validateSignalRegistryCoverage({ expectedSignals: replay.signals, recordedSignals: replay.signals });
}

export function summarizeSignalRegistryBridge(report: SignalRegistryBridgeReport): string {
  return `expected=${report.expectedSignalCount}; recorded=${report.recordedSignalCount}; missing=${report.missingSignalCount}; verdict=${report.verdict}`;
}
