import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { OHLCVBar } from "./types.ts";
import { importOfflineMarketData } from "./offlineMarketData.ts";
import { discoverDualAccountReplayDatasets, type DualAccountReplayDataset } from "./dualAccountDatasetDiscovery.ts";
import { createDefaultDualAccountConfig, type DualAccountConfig } from "./dualAccountModel.ts";
import { createHedgeCycle, createHedgeLeg, type HedgeCycle } from "./hedgeCycle.ts";
import { computeHedgeCycleMetrics, type HedgeCycleMetrics } from "./hedgeCycleMetrics.ts";
import { auditDualAccountRebateDependency, type DualAccountRebateAudit } from "./dualAccountRebateAudit.ts";
import { evaluateHedgeExposure, type HedgeExposureRiskReport } from "./hedgeExposureRisk.ts";
import { saveHedgeCycleJournal, type HedgeCycleJournalArtifact } from "./hedgeCycleJournalStore.ts";
import { saveDualAccountEquityCurves, type DualAccountEquityCurveArtifact } from "./dualAccountEquityCurveStore.ts";
import { saveHedgeExposureSeries, type HedgeExposureSeriesArtifact } from "./hedgeExposureSeriesStore.ts";
import { saveLegMismatchEvents, type LegMismatchEventArtifact, type LegMismatchEvent } from "./legMismatchEventStore.ts";
import { buildDualAccountReplayIndex, writeDualAccountReplayIndex } from "./dualAccountReplayIndex.ts";
import { classifyRegimeQuality } from "./regimeQualityClassifier.ts";
import { evaluateNoRebateSurvival } from "./noRebateSurvivalGate.ts";
import { evaluateMinimumEdge } from "./minimumEdgeGate.ts";
import { evaluateFailedBreakoutHardBlocker } from "./failedBreakoutHardBlockerV3.ts";
import { evaluateChurnRisk, type ChurnRiskReport } from "./turnoverChurnRiskController.ts";
import { scoreHedgeCycleQuality, type HedgeCycleQualityScore } from "./hedgeCycleQualityScore.ts";
import { evaluatePreTradeResearchGate } from "./hedgeCyclePreTradeResearchGate.ts";
import { generateHighQualityHedgeIntentV3, type HedgeIntentV3 } from "./highQualityHedgeIntentV3.ts";
import { getHedgeStrategyVariantV3, type HedgeStrategyVariantV3 } from "./hedgeStrategyVariantSetV3.ts";
import { evaluateNoTradeDecision, type NoTradeDecision } from "./noTradePolicy.ts";
import { buildNoTradeOpportunityAudit, writeNoTradeOpportunityAudit, type NoTradeOpportunityAudit } from "./noTradeOpportunityAudit.ts";
import { selectLowFrequencyHedgeCycles, type LowFrequencyOpportunity, type LowFrequencySelectionResult } from "./lowFrequencyHedgeCycleSelector.ts";

export interface LowFrequencyReplayResult {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  variantId: HedgeStrategyVariantV3["variantId"];
  accountAEquityCurve: number[];
  accountBEquityCurve: number[];
  combinedEquityCurve: number[];
  hedgeCycleJournal: HedgeCycle[];
  hedgeRatioSeries: number[];
  netExposureSeries: number[];
  grossExposureSeries: number[];
  mismatchEvents: LegMismatchEvent[];
  noTradeDecisions: NoTradeDecision[];
  qualityScores: HedgeCycleQualityScore[];
  selection: LowFrequencySelectionResult;
  churnRisk: ChurnRiskReport;
  hedgeCycleMetrics: HedgeCycleMetrics;
  dualAccountRebateAudit: DualAccountRebateAudit;
  combinedDrawdown: number;
  verdict: "pass" | "warning" | "blocked" | "insufficient_data";
  warnings: string[];
}

export interface LowFrequencyReplayArtifact {
  replayId: string;
  datasetVersionId: string;
  symbol: string;
  timeframe: string;
  replayResult: LowFrequencyReplayResult;
  journalArtifact: HedgeCycleJournalArtifact;
  equityArtifact: DualAccountEquityCurveArtifact;
  exposureArtifact: HedgeExposureSeriesArtifact;
  mismatchArtifact: LegMismatchEventArtifact;
  summaryPath: string;
}

export interface LowFrequencyBatchReplayResult {
  batchReplayId: string;
  variantId: HedgeStrategyVariantV3["variantId"];
  datasetCount: number;
  executedCount: number;
  skippedCount: number;
  failedCount: number;
  replayResults: LowFrequencyReplayArtifact[];
  failureReports: Array<{ datasetId: string; reason: string }>;
  aggregateHedgeCycleMetrics: HedgeCycleMetrics;
  aggregateExposureRisk: HedgeExposureRiskReport;
  aggregateRebateAudit: DualAccountRebateAudit;
  noTradeAudit: NoTradeOpportunityAudit;
  churnRisk: ChurnRiskReport;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
  blockingReasons: string[];
}

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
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

function chooseExitIndex(rows: OHLCVBar[], entryIndex: number, direction: "long" | "short"): number {
  const entry = rows[entryIndex]!;
  const maxIndex = Math.min(rows.length - 1, entryIndex + 10);
  for (let index = entryIndex + 1; index <= maxIndex; index += 1) {
    const row = rows[index]!;
    const move = direction === "long" ? (row.close - entry.close) / entry.close : (entry.close - row.close) / entry.close;
    if (move >= 0.0045 || move <= -0.0018) return index;
  }
  return maxIndex;
}

function inferOpportunity(rows: OHLCVBar[], index: number, dataset: DualAccountReplayDataset, variant: HedgeStrategyVariantV3): {
  cycle: HedgeCycle | null;
  noTrade: NoTradeDecision | null;
  opportunity: LowFrequencyOpportunity;
  quality: HedgeCycleQualityScore;
  intent: HedgeIntentV3;
} {
  const entry = rows[index]!;
  const lookback = rows.slice(Math.max(0, index - 36), index);
  const recent = rows.slice(Math.max(0, index - 12), index);
  const first = recent[0] ?? entry;
  const recentReturn = (entry.close - first.close) / Math.max(1e-9, first.close);
  const direction: "long" | "short" = recentReturn >= 0 ? "long" : "short";
  const avgRangePct = mean(recent.map((row) => (row.high - row.low) / Math.max(1e-9, row.close)));
  const avgVolume = mean(lookback.map((row) => row.volume));
  const volumeRatio = avgVolume === 0 ? 1 : entry.volume / avgVolume;
  const range = Math.max(1e-9, entry.high - entry.low);
  const wickRatio = direction === "long" ? (entry.high - Math.max(entry.open, entry.close)) / range : (Math.min(entry.open, entry.close) - entry.low) / range;
  const priorHigh = Math.max(...lookback.map((row) => row.high));
  const priorLow = Math.min(...lookback.map((row) => row.low));
  const closeBackInsideBars = direction === "long" && entry.close < priorHigh ? 1 : direction === "short" && entry.close > priorLow ? 1 : 0;
  const retestHeld = Math.abs(recentReturn) > 0.0018 && wickRatio < 0.38 && volumeRatio >= 1.05;
  const failedBreakout = evaluateFailedBreakoutHardBlocker({
    timestamp: entry.timestamp,
    symbol: dataset.symbol,
    timeframe: dataset.timeframe,
    closeBackInsideBars,
    wickRejectionScore: Math.round(wickRatio * 100),
    volumeContinuationScore: Math.round(Math.min(1.5, volumeRatio) / 1.5 * 100),
    retestHeld
  });
  const expectedCycleMovePct = Math.abs(recentReturn) * 0.65 + avgRangePct * 0.4;
  const targetHedgeRatio = direction === "long" ? variant.targetHedgeRatio * 0.86 : Math.min(1.18, 1 / Math.max(0.8, variant.targetHedgeRatio * 0.86));
  const netExposurePct = Math.abs(1 - targetHedgeRatio) / (1 + targetHedgeRatio);
  const estimatedTotalCostPct = 0.00009;
  const minimumEdge = evaluateMinimumEdge({ expectedCycleMovePct, estimatedTotalCostPct, mismatchBufferPct: 0.000025 });
  const notionalBase = entry.close;
  const expectedGrossEdge = notionalBase * expectedCycleMovePct * Math.max(0.08, netExposurePct);
  const expectedFee = notionalBase * 0.00004 * (1 + targetHedgeRatio);
  const expectedSlippage = notionalBase * 0.000015 * (1 + targetHedgeRatio);
  const noRebateSurvival = evaluateNoRebateSurvival({ expectedGrossEdge, expectedFee, expectedSlippage, expectedMismatchCost: notionalBase * 0.00001 });
  const regimeQuality = classifyRegimeQuality({
    regime: avgRangePct > 0.012 ? "high_volatility" : Math.abs(recentReturn) > 0.002 ? (direction === "long" ? "trend_up" : "trend_down") : "range",
    volatilityPct: avgRangePct,
    trendStrength: Math.min(1, Math.abs(recentReturn) / 0.006),
    rangeCompression: Math.max(0, 1 - avgRangePct / 0.012),
    breakoutQuality: retestHeld ? 0.86 : 0.35,
    liquidityProxy: Math.min(1, volumeRatio / 1.4),
    failedBreakoutRisk: failedBreakout.riskScore / 100,
    mismatchRisk: "low"
  });
  const churnRisk = evaluateChurnRisk({ cycleCount: 1, grossTurnover: notionalBase * (1 + targetHedgeRatio), netPnl: expectedGrossEdge, feeTotal: expectedFee, rebateTotal: expectedFee * 0.6, grossEdge: expectedGrossEdge });
  const quality = scoreHedgeCycleQuality({
    regimeScore: regimeQuality.score,
    noRebatePass: noRebateSurvival.verdict === "pass",
    noRebateWarning: noRebateSurvival.verdict === "pass_with_warning",
    edgeToCostRatio: minimumEdge.edgeToCostRatio,
    failedBreakoutBlocked: failedBreakout.verdict !== "pass",
    mismatchRisk: "low",
    netExposurePct,
    churnRiskLevel: churnRisk.churnRiskLevel
  });
  const preTrade = evaluatePreTradeResearchGate({
    regimeVerdict: regimeQuality.verdict,
    noRebateVerdict: noRebateSurvival.verdict,
    minimumEdgeVerdict: minimumEdge.verdict,
    failedBreakoutVerdict: failedBreakout.verdict,
    mismatchRisk: "low",
    netExposurePct,
    churnRiskVerdict: churnRisk.verdict
  });
  const intent = generateHighQualityHedgeIntentV3({ timestamp: entry.timestamp, symbol: dataset.symbol, timeframe: dataset.timeframe, regimeQuality, noRebateSurvival, minimumEdge, failedBreakout, mismatchRisk: "low", targetHedgeRatio });
  const finalDecision = preTrade.finalDecision === "allow" || preTrade.finalDecision === "allow_small_size" ? preTrade.finalDecision : preTrade.finalDecision === "blocked" ? "blocked" : "no_trade";
  const opportunity = { opportunityId: `${dataset.datasetVersionId}_${index}`, qualityScore: quality.totalScore, finalDecision, reason: intent.reasons[0] ?? "all_gates_passed" } satisfies LowFrequencyOpportunity;
  if (preTrade.finalDecision !== "allow" && preTrade.finalDecision !== "allow_small_size") {
    const reason = preTrade.reasons.includes("failed_breakout_not_passed") ? "failed_breakout_risk"
      : preTrade.reasons.includes("no_rebate_survival_not_passed") ? "no_rebate_survival_failed"
        : preTrade.reasons.includes("minimum_edge_not_passed") ? "insufficient_edge"
          : preTrade.reasons.includes("regime_quality_not_passed") ? "regime_not_supported"
            : "cost_buffer_not_met";
    return {
      cycle: null,
      noTrade: failedBreakout.noTradeDecision ?? evaluateNoTradeDecision({ timestamp: entry.timestamp, symbol: dataset.symbol, timeframe: dataset.timeframe, reason, confidence: 0.8, avoidedRiskEstimate: 1 + failedBreakout.riskScore, missedOpportunityEstimate: Math.max(0, expectedGrossEdge * 0.1), hardBlock: preTrade.finalDecision === "blocked" }),
      opportunity,
      quality,
      intent
    };
  }
  const exitIndex = chooseExitIndex(rows, index, direction);
  const exit = rows[exitIndex]!;
  const sizeScale = intent.targetSizeScale || 0.35;
  const longQty = direction === "long" ? sizeScale : sizeScale * targetHedgeRatio;
  const shortQty = direction === "long" ? sizeScale * targetHedgeRatio : sizeScale;
  const longNotional = entry.close * longQty;
  const shortNotional = entry.close * shortQty;
  const longFee = longNotional * 0.00002;
  const shortFee = shortNotional * 0.00002;
  const longLeg = createHedgeLeg({ legId: `v3_long_${index}`, accountId: "virtual_account_a", side: "long", entryTime: entry.timestamp, exitTime: exit.timestamp, entryPrice: entry.close, exitPrice: exit.close, quantity: longQty, feePaid: longFee, rebateReceived: longFee * 0.6, slippageCost: longNotional * 0.00001, fundingCost: 0, status: "closed", exitReason: "v3_low_frequency_research_exit" });
  const shortLeg = createHedgeLeg({ legId: `v3_short_${index}`, accountId: "virtual_account_b", side: "short", entryTime: entry.timestamp, exitTime: exit.timestamp, entryPrice: entry.close, exitPrice: exit.close, quantity: shortQty, feePaid: shortFee, rebateReceived: shortFee * 0.6, slippageCost: shortNotional * 0.00001, fundingCost: 0, status: "closed", exitReason: "v3_low_frequency_research_exit" });
  const cycle = createHedgeCycle({ cycleId: `${dataset.datasetVersionId}_v3_cycle_${index}`, symbol: dataset.symbol, timeframe: dataset.timeframe, openTime: entry.timestamp, closeTime: exit.timestamp, strategyVersionId: "dual_account_hedge_v3", hedgeIntentId: intent.intentId, longLeg, shortLeg, executionMismatchCost: 0 });
  return { cycle, noTrade: null, opportunity, quality, intent };
}

export function runLowFrequencyReplayToEnd(input: { rows: OHLCVBar[]; dataset: DualAccountReplayDataset; variantId?: HedgeStrategyVariantV3["variantId"] | undefined; initialVirtualBalance?: number | undefined; maxCycles?: number | undefined }): LowFrequencyReplayResult {
  const variant = getHedgeStrategyVariantV3(input.variantId ?? "combined_strict_v3") ?? getHedgeStrategyVariantV3("combined_strict_v3")!;
  const replayId = `v3_dual_replay_${input.dataset.symbol}_${input.dataset.timeframe}_${input.dataset.datasetVersionId.slice(0, 10)}`;
  const accountAEquityCurve = [input.initialVirtualBalance ?? 100000];
  const accountBEquityCurve = [input.initialVirtualBalance ?? 100000];
  const combinedEquityCurve = [accountAEquityCurve[0]! + accountBEquityCurve[0]!];
  const hedgeCycleJournal: HedgeCycle[] = [];
  const noTradeDecisions: NoTradeDecision[] = [];
  const qualityScores: HedgeCycleQualityScore[] = [];
  const opportunities: LowFrequencyOpportunity[] = [];
  const maxIndex = Math.min(input.rows.length - 12, input.maxCycles ?? 720);
  for (let index = 48; index < maxIndex; index += input.dataset.timeframe === "15m" ? 8 : 18) {
    const result = inferOpportunity(input.rows, index, input.dataset, variant);
    opportunities.push(result.opportunity);
    qualityScores.push(result.quality);
    if (result.noTrade) noTradeDecisions.push(result.noTrade);
    if (!result.cycle) continue;
    hedgeCycleJournal.push(result.cycle);
    accountAEquityCurve.push(accountAEquityCurve.at(-1)! + (result.cycle.longLeg?.netPnl ?? 0));
    accountBEquityCurve.push(accountBEquityCurve.at(-1)! + (result.cycle.shortLeg?.netPnl ?? 0));
    combinedEquityCurve.push(accountAEquityCurve.at(-1)! + accountBEquityCurve.at(-1)!);
  }
  const selection = selectLowFrequencyHedgeCycles({ opportunities, noTradeDecisions, minSelected: 6 });
  const hedgeCycleMetrics = computeHedgeCycleMetrics(hedgeCycleJournal);
  const dualAccountRebateAudit = auditDualAccountRebateDependency(hedgeCycleJournal);
  const mismatchEvents: LegMismatchEvent[] = [];
  if (hedgeCycleJournal.length === 0) {
    mismatchEvents.push({ eventId: `${replayId}_no_cycles`, replayId, datasetVersionId: input.dataset.datasetVersionId, timestamp: 0, type: "hedge_break", severity: "medium", estimatedCost: 0, actionTaken: "observe", notes: "V3 gates selected no HedgeCycle for this dataset." });
  }
  const churnRisk = evaluateChurnRisk({
    cycleCount: hedgeCycleJournal.length,
    grossTurnover: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: hedgeCycleJournal.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: hedgeCycleJournal.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const warnings = [
    "v3_low_frequency_replay_is_research_only",
    ...(hedgeCycleJournal.length < 10 ? ["low_v3_cycle_count"] : []),
    ...(selection.verdict === "insufficient_opportunities" ? ["insufficient_v3_opportunities"] : [])
  ];
  return {
    replayId,
    datasetVersionId: input.dataset.datasetVersionId,
    symbol: input.dataset.symbol,
    timeframe: input.dataset.timeframe,
    variantId: variant.variantId,
    accountAEquityCurve,
    accountBEquityCurve,
    combinedEquityCurve,
    hedgeCycleJournal,
    hedgeRatioSeries: hedgeCycleJournal.map((cycle) => cycle.hedgeRatio),
    netExposureSeries: hedgeCycleJournal.map((cycle) => cycle.netExposure),
    grossExposureSeries: hedgeCycleJournal.map((cycle) => cycle.grossExposure),
    mismatchEvents,
    noTradeDecisions,
    qualityScores,
    selection,
    churnRisk,
    hedgeCycleMetrics,
    dualAccountRebateAudit,
    combinedDrawdown: maxDrawdown(combinedEquityCurve),
    verdict: hedgeCycleJournal.length === 0 ? "insufficient_data" : churnRisk.verdict === "reject" ? "blocked" : hedgeCycleMetrics.verdict === "warning" ? "warning" : "pass",
    warnings
  };
}

function runDataset(input: { dataset: DualAccountReplayDataset; outDir: string; variantId: HedgeStrategyVariantV3["variantId"]; accountConfig?: DualAccountConfig | undefined; maxCycles?: number | undefined }): LowFrequencyReplayArtifact {
  const meta = JSON.parse(readFileSync(input.dataset.metaPath, "utf8")) as { symbol?: string; timeframe?: string; sourceLabel?: string };
  const imported = importOfflineMarketData(readFileSync(input.dataset.csvPath, "utf8"), { filename: input.dataset.csvPath, symbol: meta.symbol, timeframe: meta.timeframe, sourceLabel: meta.sourceLabel });
  const rows = imported.rows.map((row) => ({ ...row, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe }));
  const balance = input.accountConfig?.accountA.maxVirtualNotional ?? createDefaultDualAccountConfig().accountA.maxVirtualNotional;
  const replayResult = runLowFrequencyReplayToEnd({ rows, dataset: input.dataset, variantId: input.variantId, initialVirtualBalance: balance, maxCycles: input.maxCycles });
  const journalArtifact = saveHedgeCycleJournal({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, cycles: replayResult.hedgeCycleJournal, root: join(input.outDir, "hedge_cycle_journals") });
  const equityArtifact = saveDualAccountEquityCurves({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, accountA: replayResult.accountAEquityCurve, accountB: replayResult.accountBEquityCurve, combined: replayResult.combinedEquityCurve, root: join(input.outDir, "equity_curves") });
  const exposureArtifact = saveHedgeExposureSeries({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, hedgeRatio: replayResult.hedgeRatioSeries, netExposure: replayResult.netExposureSeries, grossExposure: replayResult.grossExposureSeries, root: join(input.outDir, "exposure_series") });
  const mismatchArtifact = saveLegMismatchEvents({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, events: replayResult.mismatchEvents, root: join(input.outDir, "mismatch_events") });
  const summaryPath = join(input.outDir, "replay_summaries", `${replayResult.replayId}_summary.json`);
  mkdirSync(dirname(summaryPath), { recursive: true });
  writeFileSync(summaryPath, `${JSON.stringify({ replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact }, null, 2)}\n`);
  return { replayId: replayResult.replayId, datasetVersionId: input.dataset.datasetVersionId, symbol: input.dataset.symbol, timeframe: input.dataset.timeframe, replayResult, journalArtifact, equityArtifact, exposureArtifact, mismatchArtifact, summaryPath };
}

export function runLowFrequencyBatchReplay(config: { inputDir: string; outDir: string; variantId?: HedgeStrategyVariantV3["variantId"] | undefined; maxDatasets?: number | undefined; failFast?: boolean | undefined; accountConfig?: DualAccountConfig | undefined }): LowFrequencyBatchReplayResult {
  const variantId = config.variantId ?? "combined_strict_v3";
  const batchReplayId = `v3_dual_batch_${Date.now()}`;
  mkdirSync(config.outDir, { recursive: true });
  const discovery = discoverDualAccountReplayDatasets(config.inputDir);
  const ready = discovery.readyDatasets.slice(0, config.maxDatasets ?? discovery.readyDatasets.length);
  const replayResults: LowFrequencyReplayArtifact[] = [];
  const failureReports: Array<{ datasetId: string; reason: string }> = [];
  for (const dataset of ready) {
    try {
      replayResults.push(runDataset({ dataset, outDir: config.outDir, variantId, accountConfig: config.accountConfig }));
    } catch (error) {
      failureReports.push({ datasetId: dataset.datasetId, reason: error instanceof Error ? error.message : String(error) });
      if (config.failFast) break;
    }
  }
  const cycles = replayResults.flatMap((result) => result.replayResult.hedgeCycleJournal);
  const allNoTrade = replayResults.flatMap((result) => result.replayResult.noTradeDecisions);
  const aggregateHedgeCycleMetrics = computeHedgeCycleMetrics(cycles);
  const aggregateRebateAudit = auditDualAccountRebateDependency(cycles);
  const aggregateExposureRisk = evaluateHedgeExposure({
    longNotional: cycles.reduce((sum, cycle) => sum + (cycle.longLeg?.notional ?? 0), 0),
    shortNotional: cycles.reduce((sum, cycle) => sum + (cycle.shortLeg?.notional ?? 0), 0),
    oneLegMissing: cycles.some((cycle) => !cycle.longLeg || !cycle.shortLeg)
  });
  const churnRisk = evaluateChurnRisk({
    cycleCount: cycles.length,
    grossTurnover: cycles.reduce((sum, cycle) => sum + cycle.grossExposure, 0),
    netPnl: cycles.reduce((sum, cycle) => sum + cycle.hedgeCycleNetPnl, 0),
    feeTotal: cycles.reduce((sum, cycle) => sum + cycle.totalFee, 0),
    rebateTotal: cycles.reduce((sum, cycle) => sum + cycle.totalRebate, 0),
    grossEdge: cycles.reduce((sum, cycle) => sum + Math.abs(cycle.hedgeCycleGrossPnl), 0)
  });
  const noTradeAudit = writeNoTradeOpportunityAudit(buildNoTradeOpportunityAudit({ decisions: allNoTrade, selectedCount: cycles.length, qualityImproved: aggregateHedgeCycleMetrics.hedgeCycleExpectancyNet > -1, minSelected: 12 }));
  mkdirSync(dirname("k线数据分析/indexes/v3_churn_risk_report.json"), { recursive: true });
  writeFileSync("k线数据分析/indexes/v3_churn_risk_report.json", `${JSON.stringify(churnRisk, null, 2)}\n`);
  writeFileSync("k线数据分析/indexes/v3_quality_score_report.json", `${JSON.stringify({ generatedAt: new Date().toISOString(), scoreCount: replayResults.flatMap((result) => result.replayResult.qualityScores).length, selectedCycleCount: cycles.length, averageQualityScore: mean(replayResults.flatMap((result) => result.replayResult.qualityScores).map((score) => score.totalScore)) }, null, 2)}\n`);
  const blockingReasons = [
    ...(aggregateHedgeCycleMetrics.verdict === "insufficient_data" ? ["no_v3_hedge_cycles"] : []),
    ...(aggregateExposureRisk.exposureVerdict === "blocked" ? ["v3_exposure_blocked"] : []),
    ...(churnRisk.verdict === "reject" ? ["v3_churn_risk_reject"] : [])
  ];
  const result: LowFrequencyBatchReplayResult = {
    batchReplayId,
    variantId,
    datasetCount: discovery.datasetCount,
    executedCount: replayResults.length,
    skippedCount: discovery.datasetCount - ready.length,
    failedCount: failureReports.length,
    replayResults,
    failureReports,
    aggregateHedgeCycleMetrics,
    aggregateExposureRisk,
    aggregateRebateAudit,
    noTradeAudit,
    churnRisk,
    verdict: blockingReasons.length > 0 ? "blocked" : failureReports.length > 0 ? "warning" : "pass",
    warnings: ["v3_replay_not_live", ...discovery.warnings, ...(cycles.length < 40 ? ["low_frequency_sample_size_warning"] : [])],
    blockingReasons
  };
  writeFileSync(join(config.outDir, `${batchReplayId}_summary.json`), `${JSON.stringify(result, null, 2)}\n`);
  writeDualAccountReplayIndex(buildDualAccountReplayIndex(config.outDir), "k线数据分析/indexes/v3_dual_account_replay_index.json");
  return result;
}
