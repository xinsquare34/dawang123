import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";

export interface HedgeCycleTimeframeConsistencyReport {
  generatedAt: string;
  symbols: string[];
  timeframes: string[];
  consistencyScore: number;
  conflictWarnings: string[];
  preferredResearchTimeframe: string | null;
  verdict: "pass" | "warning" | "needs_more_data";
}

export function buildHedgeCycleTimeframeConsistency(stability: HedgeCycleStabilityAuditReport): HedgeCycleTimeframeConsistencyReport {
  const symbols = [...new Set(stability.datasets.map((dataset) => dataset.symbol))];
  const timeframes = [...new Set(stability.datasets.map((dataset) => dataset.timeframe))];
  const conflictWarnings: string[] = [];
  for (const symbol of symbols) {
    const five = stability.datasets.find((dataset) => dataset.symbol === symbol && dataset.timeframe === "5m");
    const fifteen = stability.datasets.find((dataset) => dataset.symbol === symbol && dataset.timeframe === "15m");
    if (five && fifteen && Math.sign(five.hedgeCycleNetExpectancy) !== Math.sign(fifteen.hedgeCycleNetExpectancy)) conflictWarnings.push(`${symbol}:5m_15m_conflict_high_noise_risk`);
  }
  const consistencyScore = Math.max(0, 100 - conflictWarnings.length * 25 - (symbols.length < 2 ? 20 : 0) - (timeframes.length < 2 ? 20 : 0));
  return {
    generatedAt: new Date().toISOString(),
    symbols,
    timeframes,
    consistencyScore,
    conflictWarnings,
    preferredResearchTimeframe: conflictWarnings.length > 0 ? "15m" : null,
    verdict: stability.datasetCount < 2 ? "needs_more_data" : conflictWarnings.length > 0 ? "warning" : "pass"
  };
}

export function writeHedgeCycleTimeframeConsistency(report: HedgeCycleTimeframeConsistencyReport, outputPath = "k线数据分析/indexes/hedge_cycle_timeframe_consistency.json", markdownPath = "k线数据分析/dossiers/hedge_cycle_timeframe_consistency.md"): HedgeCycleTimeframeConsistencyReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, `# HedgeCycle Timeframe Consistency\n\nResearch / Backtest / Paper / Testnet-ready / No Live Execution\n\nVerdict: ${report.verdict}\n\nScore: ${report.consistencyScore}\n`);
  return report;
}
