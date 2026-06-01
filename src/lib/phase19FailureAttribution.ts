import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface Phase19FailureAttribution {
  generatedAt: string;
  v3CycleCount: number;
  noTradeRate: number;
  stabilityVerdict: string;
  regimeVerdict: string;
  churnVerdict: string;
  churnRiskLevel: string;
  primaryFailureCauses: string[];
  phase20RepairTargets: string[];
  verdict: "requires_15m_first_repair" | "requires_more_data" | "no_repair_needed";
}

function readJson<T>(path: string, fallback: T): T {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as T : fallback;
}

export function buildPhase19FailureAttribution(): Phase19FailureAttribution {
  const replay = readJson<{ replayCount?: number }>("k线数据分析/indexes/v3_dual_account_replay_index.json", {});
  const stability = readJson<{ verdict?: string; reasons?: string[]; datasets?: Array<{ hedgeCycleNetExpectancy?: number; hedgeCycleProfitFactorNet?: number | null }> }>("k线数据分析/indexes/v3_hedge_cycle_stability_audit.json", {});
  const regime = readJson<{ verdict?: string; blockedRegimes?: string[] }>("k线数据分析/indexes/v3_hedge_cycle_regime_audit.json", {});
  const churn = readJson<{ verdict?: string; churnRiskLevel?: string }>("k线数据分析/indexes/v3_churn_risk_report.json", {});
  const noTrade = readJson<{ noTradeRate?: number }>("k线数据分析/indexes/no_trade_opportunity_audit.json", {});
  const v3CycleCount = (stability.datasets ?? []).reduce((sum, dataset) => sum + (dataset.hedgeCycleProfitFactorNet === null ? 0 : 1), 0);
  const primaryFailureCauses = [
    ...new Set([
      ...(stability.reasons ?? []),
      ...(regime.blockedRegimes?.includes("failed_breakout") ? ["failed_breakout_blocked"] : []),
      ...(churn.verdict === "reject" ? ["churn_risk_extreme"] : [])
    ])
  ];
  const phase20RepairTargets = ["15m_first_selector", "anti_churn_gate", "no_rebate_edge_expansion", "failed_breakout_full_no_trade", "hedge_cycle_exit_v4", "loss_tail_reduction"];
  const verdict: Phase19FailureAttribution["verdict"] = (replay.replayCount ?? 0) === 0 ? "requires_more_data" : primaryFailureCauses.length > 0 ? "requires_15m_first_repair" : "no_repair_needed";
  return {
    generatedAt: new Date().toISOString(),
    v3CycleCount,
    noTradeRate: noTrade.noTradeRate ?? 0,
    stabilityVerdict: stability.verdict ?? "unknown",
    regimeVerdict: regime.verdict ?? "unknown",
    churnVerdict: churn.verdict ?? "unknown",
    churnRiskLevel: churn.churnRiskLevel ?? "unknown",
    primaryFailureCauses,
    phase20RepairTargets,
    verdict
  };
}

export function writePhase19FailureAttribution(report = buildPhase19FailureAttribution(), jsonPath = "k线数据分析/indexes/phase19_failure_attribution.json", markdownPath = "k线数据分析/dossiers/phase19_failure_attribution.md"): Phase19FailureAttribution {
  mkdirSync(dirname(jsonPath), { recursive: true });
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, `# Phase 19 Failure Attribution\n\nResearch / Backtest / Paper / Testnet-ready / No Live Execution\n\nVerdict: ${report.verdict}\n\nFailure causes: ${report.primaryFailureCauses.join(", ") || "none"}\n\nRepair targets: ${report.phase20RepairTargets.join(", ")}\n`);
  return report;
}
