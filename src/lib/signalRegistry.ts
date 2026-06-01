import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export type SignalType = "long_candidate" | "short_candidate" | "hedge_candidate" | "reject_signal" | "risk_block" | "observe_only";
export type SignalFinalAction = "reject" | "observe_only" | "paper_simulation" | "blocked";

export interface SignalRecord {
  signalId: string;
  createdAt: string;
  datasetId: string;
  strategyVersionId: string;
  strategyName: string;
  symbol: string;
  timeframe: string;
  timestamp: number;
  barIndex: number;
  regime: string;
  signalType: SignalType;
  featureSnapshot: Record<string, number | string | boolean>;
  expectedEdge: number;
  confidence: number;
  costEstimate: number;
  riskFlags: string[];
  finalAction: SignalFinalAction;
  actualOutcome?: number;
  outcomeLabel?: "positive" | "negative" | "flat" | "blocked";
  failureReason?: string | undefined;
}

interface SignalStore {
  signals: SignalRecord[];
}

function readStore(path = "data/research/signals.json"): SignalStore {
  if (!existsSync(path)) return { signals: [] };
  return JSON.parse(readFileSync(path, "utf8")) as SignalStore;
}

function writeStore(store: SignalStore, path = "data/research/signals.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function recordSignal(signal: Omit<SignalRecord, "signalId" | "createdAt"> & { signalId?: string; createdAt?: string }, path?: string): SignalRecord {
  if (signal.finalAction === "paper_simulation" && signal.signalType === "risk_block") throw new Error("risk_block_signal_cannot_be_paper_simulation");
  const record: SignalRecord = {
    ...signal,
    signalId: signal.signalId ?? `signal_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: signal.createdAt ?? new Date().toISOString()
  };
  const store = readStore(path);
  store.signals.push(record);
  writeStore(store, path);
  return record;
}

export function listSignalsByStrategy(strategyVersionId: string, path?: string): SignalRecord[] {
  return readStore(path).signals.filter((signal) => signal.strategyVersionId === strategyVersionId);
}

export function listSignalsByDataset(datasetId: string, path?: string): SignalRecord[] {
  return readStore(path).signals.filter((signal) => signal.datasetId === datasetId);
}

export function attachOutcomeToSignal(input: {
  signalId: string;
  actualOutcome: number;
  failureReason?: string | undefined;
  path?: string | undefined;
}): SignalRecord {
  const store = readStore(input.path);
  const index = store.signals.findIndex((signal) => signal.signalId === input.signalId);
  if (index < 0) throw new Error(`signal_not_found:${input.signalId}`);
  const outcomeLabel: SignalRecord["outcomeLabel"] = input.actualOutcome > 0 ? "positive" : input.actualOutcome < 0 ? "negative" : "flat";
  const updated: SignalRecord = { ...store.signals[index]!, actualOutcome: input.actualOutcome, outcomeLabel, failureReason: input.failureReason };
  store.signals[index] = updated;
  writeStore(store, input.path);
  return updated;
}

export function summarizeSignalOutcomes(signals: Array<Pick<SignalRecord, "outcomeLabel" | "finalAction">>): { count: number; positive: number; negative: number; blocked: number; hitRate: number } {
  const positive = signals.filter((signal) => signal.outcomeLabel === "positive").length;
  const negative = signals.filter((signal) => signal.outcomeLabel === "negative").length;
  const blocked = signals.filter((signal) => signal.finalAction === "blocked").length;
  return { count: signals.length, positive, negative, blocked, hitRate: positive + negative === 0 ? 0 : positive / (positive + negative) };
}

export function computeSignalHitRateByRegime(signals: Array<Pick<SignalRecord, "outcomeLabel" | "finalAction" | "regime">>): Record<string, number> {
  const regimes = [...new Set(signals.map((signal) => signal.regime))];
  return Object.fromEntries(regimes.map((regime) => {
    const subset = signals.filter((signal) => signal.regime === regime);
    return [regime, summarizeSignalOutcomes(subset).hitRate];
  }));
}

export function computeSignalCostAdjustedOutcome(signal: Pick<SignalRecord, "actualOutcome" | "costEstimate">): number | null {
  if (signal.actualOutcome === undefined) return null;
  return signal.actualOutcome - signal.costEstimate;
}
