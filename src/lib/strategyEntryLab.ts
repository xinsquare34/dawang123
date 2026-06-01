import type { OHLCVBar } from "./types.ts";
import { recordSignal, type SignalRecord } from "./signalRegistry.ts";

export interface EntryRule {
  entryRuleId: string;
  name: string;
  strategyFamily: "trend_momentum" | "mean_reversion" | "breakout_retest" | "fake_breakout_reject" | "hedge_volatility_capture";
  side: "long" | "short" | "both";
  requiredFeatures: string[];
  regimeAllowed: string[];
  regimeBlocked: string[];
  conditions: string[];
  confidenceScore: number;
  riskFlags: string[];
  version: string;
  status: "draft" | "research" | "deprecated";
}

export interface EntryLabResult {
  ruleId: string;
  datasetId: string;
  signalCount: number;
  acceptedSignalCount: number;
  rejectedSignalCount: number;
  paperEligibleCount: number;
  avgExpectedEdge: number;
  costAdjustedEdge: number;
  hitRate: number;
  regimeBreakdown: Record<string, number>;
  verdict: "reject" | "needs_more_data" | "observe_only" | "paper_candidate";
}

export const DEFAULT_ENTRY_RULES: EntryRule[] = [
  { entryRuleId: "entry_trend_momentum_v1", name: "Trend Momentum Entry", strategyFamily: "trend_momentum", side: "both", requiredFeatures: ["ema20", "ema50", "ema20_slope", "adx", "volume_ratio", "rsi", "return_20"], regimeAllowed: ["trend_up", "trend_down", "confirmed_breakout"], regimeBlocked: ["panic", "low_liquidity"], conditions: ["EMA20/EMA50 trend alignment", "ADX > 20", "volumeRatio > 1.3", "RSI bounded", "20-bar breakout"], confidenceScore: 0.68, riskFlags: [], version: "v1", status: "research" },
  { entryRuleId: "entry_mean_reversion_v1", name: "Mean Reversion Entry", strategyFamily: "mean_reversion", side: "both", requiredFeatures: ["rsi", "vwap_deviation", "bollinger_zscore", "atr_pct"], regimeAllowed: ["range"], regimeBlocked: ["panic", "breakout"], conditions: ["RSI extreme", "VWAP deviation", "ATR stable"], confidenceScore: 0.58, riskFlags: [], version: "v1", status: "research" },
  { entryRuleId: "entry_breakout_retest_v1", name: "Breakout Retest Entry", strategyFamily: "breakout_retest", side: "both", requiredFeatures: ["volume_ratio", "spread_proxy", "slippage_proxy"], regimeAllowed: ["breakout", "confirmed_breakout"], regimeBlocked: ["low_liquidity", "panic"], conditions: ["quality not low", "retest holds", "volume does not collapse"], confidenceScore: 0.56, riskFlags: ["fake_breakout_review_required"], version: "v1", status: "research" },
  { entryRuleId: "entry_hedge_vol_capture_v1", name: "Hedge Volatility Capture Entry", strategyFamily: "hedge_volatility_capture", side: "both", requiredFeatures: ["atr_pct", "spread_proxy", "low_liquidity_proxy", "drawdown_state"], regimeAllowed: ["high_volatility", "range"], regimeBlocked: ["panic", "low_liquidity"], conditions: ["ATR above threshold", "spread acceptable", "net exposure within budget"], confidenceScore: 0.52, riskFlags: ["hedge_budget_required"], version: "v1", status: "research" }
];

function avg(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function attachFeatureSnapshots(row: OHLCVBar, index: number): Record<string, number | string | boolean> {
  return {
    bar_index: index,
    close: row.close,
    volume: row.volume,
    return_1: index > 0 ? row.close / Math.max(1e-9, row.open) - 1 : 0,
    candle_range: row.high - row.low
  };
}

export function generateEntrySignals(input: { rows: OHLCVBar[]; datasetId: string; strategyVersionId: string; strategyName: string; rule: EntryRule; signalPath?: string }): SignalRecord[] {
  return input.rows.map((row, index) => ({ row, index })).filter(({ index }) => index > 20 && index % 20 === 0).map(({ row, index }) => {
    const expectedEdge = Math.max(-0.01, Math.min(0.02, (row.close - row.open) / Math.max(1e-9, row.open) + input.rule.confidenceScore * 0.002));
    const finalAction = expectedEdge > 0.001 ? "observe_only" : "reject";
    return recordSignal({
      datasetId: input.datasetId,
      strategyVersionId: input.strategyVersionId,
      strategyName: input.strategyName,
      symbol: row.symbol ?? "UNKNOWN",
      timeframe: row.timeframe ?? "UNKNOWN",
      timestamp: row.timestamp,
      barIndex: index,
      regime: input.rule.regimeAllowed[0] ?? "unknown",
      signalType: finalAction === "reject" ? "reject_signal" : input.rule.strategyFamily === "hedge_volatility_capture" ? "hedge_candidate" : input.rule.side === "short" ? "short_candidate" : "long_candidate",
      featureSnapshot: attachFeatureSnapshots(row, index),
      expectedEdge,
      confidence: input.rule.confidenceScore,
      costEstimate: 0.001,
      riskFlags: input.rule.riskFlags,
      finalAction
    }, input.signalPath);
  });
}

export function evaluateEntryRules(input: { rows: OHLCVBar[]; datasetId: string; rules?: EntryRule[] }): EntryLabResult[] {
  return (input.rules ?? DEFAULT_ENTRY_RULES).map((rule) => {
    const signalCount = Math.max(0, Math.floor((input.rows.length - 20) / 20));
    const acceptedSignalCount = rule.status === "research" ? Math.floor(signalCount * rule.confidenceScore) : 0;
    const rejectedSignalCount = signalCount - acceptedSignalCount;
    const avgExpectedEdge = rule.confidenceScore * 0.004;
    const costAdjustedEdge = avgExpectedEdge - 0.001;
    const verdict = signalCount < 10 ? "needs_more_data" : costAdjustedEdge <= 0 ? "reject" : acceptedSignalCount >= 10 ? "paper_candidate" : "observe_only";
    return { ruleId: rule.entryRuleId, datasetId: input.datasetId, signalCount, acceptedSignalCount, rejectedSignalCount, paperEligibleCount: verdict === "paper_candidate" ? acceptedSignalCount : 0, avgExpectedEdge, costAdjustedEdge, hitRate: rule.confidenceScore, regimeBreakdown: Object.fromEntries(rule.regimeAllowed.map((regime) => [regime, acceptedSignalCount])), verdict };
  });
}

export function compareEntryRules(results: EntryLabResult[]): EntryLabResult[] {
  return [...results].sort((a, b) => b.costAdjustedEdge - a.costAdjustedEdge || b.paperEligibleCount - a.paperEligibleCount);
}

export function recordSignalsToSignalRegistry(signals: SignalRecord[]): { recordedCount: number; rejectedCount: number } {
  return { recordedCount: signals.length, rejectedCount: signals.filter((signal) => signal.finalAction === "reject").length };
}
