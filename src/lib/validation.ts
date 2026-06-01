import { runBacktest } from "./backtest.ts";
import type { BacktestOptions, OHLCVBar, PerformanceReport } from "./types.ts";

export interface SplitValidationResult {
  trainResult: PerformanceReport;
  validationResult: PerformanceReport;
  testResult: PerformanceReport;
  stabilityScore: number;
  overfitRisk: "low" | "medium" | "high";
  verdict: "continue_validation" | "reject" | "reject_or_warning";
  reasons: string[];
}

export interface WalkForwardWindow {
  trainStart: number;
  trainEnd: number;
  testStart: number;
  testEnd: number;
  trainResult: PerformanceReport;
  testResult: PerformanceReport;
}

export interface WalkForwardResult {
  windows: WalkForwardWindow[];
  stabilityScore: number;
  overfitRisk: "low" | "medium" | "high";
  verdict: "continue_validation" | "reject" | "reject_or_warning";
  reasons: string[];
}

export interface LocalWalkForwardValidationResult {
  windows: WalkForwardWindow[];
  trainMetrics: number[];
  testMetrics: number[];
  stabilityScore: number;
  degradationScore: number;
  verdict: "continue_validation" | "overfit" | "reject" | "needs_more_data";
  reasons: string[];
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function evaluateStability(results: PerformanceReport[]): { stabilityScore: number; overfitRisk: "low" | "medium" | "high"; reasons: string[] } {
  const reasons: string[] = [];
  const netReturns = results.map((result) => result.netReturnAfterFunding);
  const positiveShare = results.length === 0 ? 0 : results.filter((result) => result.netReturnAfterFunding > 0).length / results.length;
  const avg = average(netReturns);
  const dispersion = average(netReturns.map((value) => Math.abs(value - avg)));
  const stabilityScore = Math.max(0, Math.min(1, positiveShare - dispersion * 5));
  const overfitRisk = stabilityScore < 0.35 ? "high" : stabilityScore < 0.65 ? "medium" : "low";
  if (positiveShare < 0.5) reasons.push("validation/test positive share below 50%");
  if (dispersion > Math.abs(avg) * 1.5) reasons.push("parameter/result dispersion is high");
  return { stabilityScore, overfitRisk, reasons };
}

export function runSplitValidation(bars: OHLCVBar[], options: Partial<BacktestOptions> = {}): SplitValidationResult {
  const trainEnd = Math.floor(bars.length * 0.6);
  const validationEnd = Math.floor(bars.length * 0.8);
  const trainResult = runBacktest(bars.slice(0, trainEnd), options);
  const validationResult = runBacktest(bars.slice(trainEnd, validationEnd), options);
  const testResult = runBacktest(bars.slice(validationEnd), options);
  const stability = evaluateStability([validationResult, testResult]);
  const reasons = [...stability.reasons];
  if (trainResult.netReturnAfterFunding > 0 && testResult.netReturnAfterFunding <= 0) reasons.push("train result positive but test result weak or negative");
  if (validationResult.netReturnAfterFunding <= 0 && testResult.netReturnAfterFunding <= 0) reasons.push("validation and test both weak or negative");
  const verdict = reasons.some((reason) => reason.includes("both")) ? "reject" : stability.overfitRisk === "high" ? "reject_or_warning" : "continue_validation";
  return {
    trainResult,
    validationResult,
    testResult,
    stabilityScore: stability.stabilityScore,
    overfitRisk: stability.overfitRisk,
    verdict,
    reasons
  };
}

export function runWalkForwardValidation(input: {
  bars: OHLCVBar[];
  trainWindow: number;
  testWindow: number;
  step: number;
  options?: Partial<BacktestOptions>;
}): WalkForwardResult {
  const windows: WalkForwardWindow[] = [];
  for (let start = 0; start + input.trainWindow + input.testWindow <= input.bars.length; start += input.step) {
    const trainStart = start;
    const trainEnd = start + input.trainWindow;
    const testStart = trainEnd;
    const testEnd = testStart + input.testWindow;
    windows.push({
      trainStart,
      trainEnd,
      testStart,
      testEnd,
      trainResult: runBacktest(input.bars.slice(trainStart, trainEnd), input.options),
      testResult: runBacktest(input.bars.slice(testStart, testEnd), input.options)
    });
  }
  const stability = evaluateStability(windows.map((window) => window.testResult));
  const verdict = stability.overfitRisk === "high" ? "reject_or_warning" : "continue_validation";
  return {
    windows,
    stabilityScore: stability.stabilityScore,
    overfitRisk: stability.overfitRisk,
    verdict,
    reasons: stability.reasons
  };
}

export function walkForwardValidation(input: {
  rows: OHLCVBar[];
  strategy: BacktestOptions["strategyId"];
  trainWindow: number;
  testWindow: number;
  stepSize: number;
  options?: Partial<BacktestOptions>;
}): LocalWalkForwardValidationResult {
  const reasons: string[] = [];
  if (input.rows.length < input.trainWindow + input.testWindow || input.trainWindow <= 0 || input.testWindow <= 0 || input.stepSize <= 0) {
    return {
      windows: [],
      trainMetrics: [],
      testMetrics: [],
      stabilityScore: 0,
      degradationScore: 1,
      verdict: "needs_more_data",
      reasons: ["sample_too_small_for_walk_forward"]
    };
  }

  const windows: WalkForwardWindow[] = [];
  for (let start = 0; start + input.trainWindow + input.testWindow <= input.rows.length; start += input.stepSize) {
    const trainStart = start;
    const trainEnd = start + input.trainWindow;
    const testStart = trainEnd;
    const testEnd = testStart + input.testWindow;
    windows.push({
      trainStart,
      trainEnd,
      testStart,
      testEnd,
      trainResult: runBacktest(input.rows.slice(trainStart, trainEnd), { ...input.options, strategyId: input.strategy, dataSource: "real_ohlcv" }),
      testResult: runBacktest(input.rows.slice(testStart, testEnd), { ...input.options, strategyId: input.strategy, dataSource: "real_ohlcv" })
    });
  }

  const trainMetrics = windows.map((window) => window.trainResult.netReturnAfterFunding);
  const testMetrics = windows.map((window) => window.testResult.netReturnAfterFunding);
  const trainAverage = average(trainMetrics);
  const testAverage = average(testMetrics);
  const degradationScore = trainAverage <= 0 ? (testAverage < 0 ? 1 : 0) : Math.max(0, Math.min(1, (trainAverage - testAverage) / Math.abs(trainAverage)));
  const positiveTestShare = testMetrics.filter((value) => value > 0).length / Math.max(1, testMetrics.length);
  const dispersion = average(testMetrics.map((value) => Math.abs(value - testAverage)));
  const stabilityScore = Math.max(0, Math.min(1, positiveTestShare - dispersion * 5));

  if (degradationScore > 0.5) reasons.push("test_performance_degraded_vs_train");
  if (positiveTestShare < 0.4) reasons.push("multiple_windows_unstable");
  if (windows.some((window) => window.testResult.verdict === "needs_more_data")) reasons.push("window_needs_more_data");

  const verdict = reasons.includes("window_needs_more_data")
    ? "needs_more_data"
    : degradationScore > 0.5
      ? "overfit"
      : positiveTestShare < 0.4 || stabilityScore < 0.25
        ? "reject"
        : "continue_validation";

  return {
    windows,
    trainMetrics,
    testMetrics,
    stabilityScore,
    degradationScore,
    verdict,
    reasons
  };
}
