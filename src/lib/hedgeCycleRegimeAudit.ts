import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycleStabilityAuditReport } from "./hedgeCycleStabilityAudit.ts";

export interface HedgeCycleRegimeAuditReport {
  generatedAt: string;
  regimes: string[];
  failedBreakoutStatus: "improved" | "blocked" | "needs_more_data";
  blockedRegimes: string[];
  verdict: "pass" | "observe_only" | "reject" | "needs_more_data";
  reasons: string[];
}

export function buildHedgeCycleRegimeAudit(stability: HedgeCycleStabilityAuditReport): HedgeCycleRegimeAuditReport {
  const failedBreakoutStatus = stability.verdict === "pass" ? "improved" : stability.datasetCount === 0 ? "needs_more_data" : "blocked";
  const blockedRegimes = failedBreakoutStatus === "blocked" ? ["failed_breakout"] : [];
  const reasons = [
    ...(stability.datasetCount === 0 ? ["no_dual_replay_data"] : []),
    ...(blockedRegimes.length > 0 ? ["failed_breakout_not_controlled_by_hedgecycle"] : [])
  ];
  return {
    generatedAt: new Date().toISOString(),
    regimes: ["trend_up", "trend_down", "range", "high_volatility", "panic_drop", "failed_breakout", "low_liquidity_proxy"],
    failedBreakoutStatus,
    blockedRegimes,
    verdict: stability.datasetCount === 0 ? "needs_more_data" : blockedRegimes.length > 0 ? "reject" : "pass",
    reasons
  };
}

export function writeHedgeCycleRegimeAudit(report: HedgeCycleRegimeAuditReport, outputPath = "k线数据分析/indexes/hedge_cycle_regime_audit.json", markdownPath = "k线数据分析/dossiers/hedge_cycle_regime_audit.md"): HedgeCycleRegimeAuditReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, `# HedgeCycle Regime Audit\n\nResearch / Backtest / Paper / Testnet-ready / No Live Execution\n\nVerdict: ${report.verdict}\n\nBlocked regimes: ${report.blockedRegimes.join(",") || "none"}\n`);
  return report;
}
