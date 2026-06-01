import type { OHLCVBar } from "./types.ts";
import type { DualAccountConfig } from "./dualAccountModel.ts";
import { createDefaultDualAccountConfig } from "./dualAccountModel.ts";
import type { HedgeCycle } from "./hedgeCycle.ts";
import { createHedgeCycle, createHedgeLeg } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";

export interface DualAccountReplayState {
  currentIndex: number;
  accountAEquity: number;
  accountBEquity: number;
  combinedEquity: number;
  visibleRowsCount: number;
  hedgeCycles: HedgeCycle[];
}

export interface DualAccountPaperReplayResult {
  replayId: string;
  datasetVersionId: string;
  accountAEquityCurve: number[];
  accountBEquityCurve: number[];
  combinedEquityCurve: number[];
  longLegJournal: unknown[];
  shortLegJournal: unknown[];
  hedgeCycleJournal: HedgeCycle[];
  hedgeRatioSeries: number[];
  netExposureSeries: number[];
  grossExposureSeries: number[];
  mismatchEvents: string[];
  rebalanceEvents: string[];
  emergencyExitEvents: string[];
  combinedDrawdown: number;
  hedgeCycleMetrics: HedgeCycleMetrics;
  dualAccountRebateAudit: DualAccountRebateAudit;
  verdict: "pass" | "warning" | "blocked" | "insufficient_data";
}

export function initializeDualAccountReplay(input: { initialVirtualBalance?: number | undefined; accountConfig?: DualAccountConfig | undefined }): DualAccountReplayState {
  const balance = input.initialVirtualBalance ?? 100000;
  const config = input.accountConfig ?? createDefaultDualAccountConfig();
  return { currentIndex: 0, accountAEquity: balance, accountBEquity: balance, combinedEquity: balance * 2, visibleRowsCount: 0, hedgeCycles: config.noLiveExecution ? [] : [] };
}

function createCycleFromBars(rows: OHLCVBar[], index: number, datasetVersionId: string): HedgeCycle | null {
  const entry = rows[index];
  const exit = rows[index + 1];
  if (!entry || !exit) return null;
  const quantity = 1;
  const fee = entry.close * quantity * 0.0005 * 2;
  const rebate = fee * 0.6;
  const longLeg = createHedgeLeg({ legId: `long_${index}`, accountId: "virtual_account_a", side: "long", entryTime: entry.timestamp, exitTime: exit.timestamp, entryPrice: entry.close, exitPrice: exit.close, quantity, feePaid: fee, rebateReceived: rebate, slippageCost: entry.close * 0.0002, fundingCost: 0, status: "closed", exitReason: "dual_replay_step" });
  const shortLeg = createHedgeLeg({ legId: `short_${index}`, accountId: "virtual_account_b", side: "short", entryTime: entry.timestamp, exitTime: exit.timestamp, entryPrice: entry.close, exitPrice: exit.close, quantity, feePaid: fee, rebateReceived: rebate, slippageCost: entry.close * 0.0002, fundingCost: 0, status: "closed", exitReason: "dual_replay_step" });
  return createHedgeCycle({ cycleId: `${datasetVersionId}_cycle_${index}`, symbol: entry.symbol ?? "UNKNOWN", timeframe: entry.timeframe ?? "unknown", openTime: entry.timestamp, closeTime: exit.timestamp, strategyVersionId: "dual_account_replay", hedgeIntentId: `intent_${index}`, longLeg, shortLeg, executionMismatchCost: 0 });
}

export function stepDualAccountReplay(state: DualAccountReplayState, rows: OHLCVBar[], datasetVersionId: string): DualAccountReplayState {
  const nextIndex = state.currentIndex + 1;
  const cycle = createCycleFromBars(rows, state.currentIndex, datasetVersionId);
  const accountAEquity = state.accountAEquity + (cycle?.longLeg?.netPnl ?? 0);
  const accountBEquity = state.accountBEquity + (cycle?.shortLeg?.netPnl ?? 0);
  return {
    currentIndex: nextIndex,
    accountAEquity,
    accountBEquity,
    combinedEquity: accountAEquity + accountBEquity,
    visibleRowsCount: nextIndex + 1,
    hedgeCycles: cycle ? [...state.hedgeCycles, cycle] : state.hedgeCycles
  };
}

function maxDrawdown(curve: number[]): number {
  let peak = curve[0] ?? 0;
  let drawdown = 0;
  for (const value of curve) {
    peak = Math.max(peak, value);
    drawdown = Math.max(drawdown, peak - value);
  }
  return drawdown;
}

export function runDualAccountReplayToEnd(input: { rows: OHLCVBar[]; datasetVersionId: string; initialVirtualBalance?: number | undefined; maxCycles?: number | undefined }): DualAccountPaperReplayResult {
  let state = initializeDualAccountReplay({ initialVirtualBalance: input.initialVirtualBalance });
  const accountAEquityCurve = [state.accountAEquity];
  const accountBEquityCurve = [state.accountBEquity];
  const combinedEquityCurve = [state.combinedEquity];
  const maxSteps = Math.min(input.rows.length - 1, input.maxCycles ?? 25);
  for (let index = 0; index < maxSteps; index += 1) {
    state = stepDualAccountReplay(state, input.rows, input.datasetVersionId);
    accountAEquityCurve.push(state.accountAEquity);
    accountBEquityCurve.push(state.accountBEquity);
    combinedEquityCurve.push(state.combinedEquity);
  }
  const hedgeCycleMetrics = computeHedgeCycleMetrics(state.hedgeCycles);
  const dualAccountRebateAudit = auditDualAccountRebateDependency(state.hedgeCycles);
  return {
    replayId: `dual_replay_${input.datasetVersionId}`,
    datasetVersionId: input.datasetVersionId,
    accountAEquityCurve,
    accountBEquityCurve,
    combinedEquityCurve,
    longLegJournal: state.hedgeCycles.map((cycle) => cycle.longLeg),
    shortLegJournal: state.hedgeCycles.map((cycle) => cycle.shortLeg),
    hedgeCycleJournal: state.hedgeCycles,
    hedgeRatioSeries: state.hedgeCycles.map((cycle) => cycle.hedgeRatio),
    netExposureSeries: state.hedgeCycles.map((cycle) => cycle.netExposure),
    grossExposureSeries: state.hedgeCycles.map((cycle) => cycle.grossExposure),
    mismatchEvents: [],
    rebalanceEvents: [],
    emergencyExitEvents: [],
    combinedDrawdown: maxDrawdown(combinedEquityCurve),
    hedgeCycleMetrics,
    dualAccountRebateAudit,
    verdict: state.hedgeCycles.length === 0 ? "insufficient_data" : dualAccountRebateAudit.verdict === "reject" ? "warning" : "pass"
  };
}

export function recordHedgeCycle(result: DualAccountPaperReplayResult, cycle: HedgeCycle): DualAccountPaperReplayResult {
  return { ...result, hedgeCycleJournal: [...result.hedgeCycleJournal, cycle] };
}

export function computeCombinedEquityCurve(accountA: number[], accountB: number[]): number[] {
  return accountA.map((value, index) => value + (accountB[index] ?? 0));
}
