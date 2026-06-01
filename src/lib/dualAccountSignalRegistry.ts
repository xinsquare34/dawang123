import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface DualAccountSignal {
  hedgeSignalId: string;
  hedgeCycleId: string;
  hedgeIntentId: string;
  longLegSignalId: string | null;
  shortLegSignalId: string | null;
  pairingStatus: "paired" | "unpaired" | "missing_long" | "missing_short" | "blocked";
  targetHedgeRatio: number;
  targetNetExposurePct: number;
  expectedCycleEdge: number;
  expectedCombinedCost: number;
  executionMismatchRisk: "low" | "medium" | "high";
  finalAction: "observe_only" | "paper_replay" | "blocked";
}

export interface DualAccountSignalStore {
  signals: DualAccountSignal[];
}

export interface DualAccountSignalSummary {
  total: number;
  paired: number;
  blocked: number;
  missingLong: number;
  missingShort: number;
  primaryRankingEligible: number;
  verdict: "pass" | "warning" | "blocked";
}

function readStore(path = "data/research/dual_account_signals.json"): DualAccountSignalStore {
  if (!existsSync(path)) return { signals: [] };
  return JSON.parse(readFileSync(path, "utf8")) as DualAccountSignalStore;
}

function writeStore(store: DualAccountSignalStore, path = "data/research/dual_account_signals.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function validateDualAccountSignal(signal: DualAccountSignal): { verdict: "pass" | "blocked"; reasons: string[] } {
  const extraKeys = Object.keys(signal as unknown as Record<string, unknown>);
  const hasForbiddenLinkage = extraKeys.some((key) => ["orderId", "exchangeOrderId", "executionId"].includes(key));
  const reasons = [
    ...(hasForbiddenLinkage ? ["forbidden_execution_linkage_field"] : []),
    ...(signal.finalAction === "blocked" ? ["final_action_blocked"] : []),
    ...(signal.pairingStatus === "missing_long" ? ["missing_long_signal"] : []),
    ...(signal.pairingStatus === "missing_short" ? ["missing_short_signal"] : []),
    ...(signal.pairingStatus === "unpaired" ? ["unpaired_signal"] : [])
  ];
  return { verdict: reasons.some((reason) => reason !== "final_action_blocked") ? "blocked" : signal.finalAction === "blocked" ? "blocked" : "pass", reasons };
}

export function createDualAccountSignal(input: Omit<DualAccountSignal, "pairingStatus" | "finalAction"> & { finalAction?: DualAccountSignal["finalAction"] }): DualAccountSignal {
  const pairingStatus: DualAccountSignal["pairingStatus"] =
    !input.longLegSignalId && !input.shortLegSignalId ? "unpaired"
      : !input.longLegSignalId ? "missing_long"
        : !input.shortLegSignalId ? "missing_short"
          : "paired";
  const finalAction = input.finalAction ?? (pairingStatus === "paired" ? "paper_replay" : "blocked");
  return { ...input, pairingStatus, finalAction };
}

export function recordDualAccountSignal(signal: DualAccountSignal, path?: string): DualAccountSignal {
  const validation = validateDualAccountSignal(signal);
  const record = validation.verdict === "blocked" ? { ...signal, finalAction: "blocked" as const, pairingStatus: signal.pairingStatus === "paired" ? "blocked" as const : signal.pairingStatus } : signal;
  const store = readStore(path);
  store.signals.push(record);
  writeStore(store, path);
  return record;
}

export function listDualAccountSignals(path?: string): DualAccountSignal[] {
  return readStore(path).signals;
}

export function summarizeDualAccountSignals(signals: DualAccountSignal[]): DualAccountSignalSummary {
  const paired = signals.filter((signal) => signal.pairingStatus === "paired").length;
  const blocked = signals.filter((signal) => signal.finalAction === "blocked" || signal.pairingStatus === "blocked").length;
  const missingLong = signals.filter((signal) => signal.pairingStatus === "missing_long").length;
  const missingShort = signals.filter((signal) => signal.pairingStatus === "missing_short").length;
  return {
    total: signals.length,
    paired,
    blocked,
    missingLong,
    missingShort,
    primaryRankingEligible: signals.filter((signal) => signal.pairingStatus === "paired" && signal.finalAction !== "blocked").length,
    verdict: blocked > 0 || missingLong > 0 || missingShort > 0 ? "blocked" : paired === signals.length ? "pass" : "warning"
  };
}
