import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface Phase19StrategyRedesignDossierInput {
  generatedAt?: string;
  phase18Delta?: unknown;
  noTradeAudit?: unknown;
  stability?: { verdict?: string; reasons?: string[]; stabilityScore?: number; datasetCount?: number };
  regime?: { verdict?: string; blockedRegimes?: string[] };
  timeframe?: { verdict?: string; consistencyScore?: number };
  robustness?: { verdict?: string; totalScore?: number; reasons?: string[] };
  eligibility?: { eligibleForExpandedPaperReplay?: boolean; blockingReasons?: string[] };
  promotion?: { verdict?: string; reasons?: string[] };
  churnRisk?: { churnRiskLevel?: string; verdict?: string };
}

export interface Phase19StrategyRedesignDossierJson extends Phase19StrategyRedesignDossierInput {
  dossierId: string;
  safetyBoundary: "Research / Backtest / Paper / Testnet-ready / No Live Execution";
  primaryMetric: "HedgeCycle";
  singleLegMetricsStatus: "diagnostic_only";
  noLiveExecution: true;
  forbiddenWordsFound: string[];
}

const FORBIDDEN = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"];

function readJson<T>(path: string, fallback: T): T {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as T : fallback;
}

export function buildPhase19DossierInput(): Phase19StrategyRedesignDossierInput {
  return {
    generatedAt: new Date().toISOString(),
    phase18Delta: readJson("k线数据分析/indexes/phase18_failure_delta_review.json", {}),
    noTradeAudit: readJson("k线数据分析/indexes/no_trade_opportunity_audit.json", {}),
    stability: readJson("k线数据分析/indexes/v3_hedge_cycle_stability_audit.json", {}),
    regime: readJson("k线数据分析/indexes/v3_hedge_cycle_regime_audit.json", {}),
    timeframe: readJson("k线数据分析/indexes/v3_hedge_cycle_timeframe_consistency.json", {}),
    robustness: readJson("k线数据分析/indexes/v3_dual_account_robustness_score.json", {}),
    eligibility: readJson("k线数据分析/indexes/v3_dual_account_paper_replay_eligibility.json", {}),
    promotion: readJson("k线数据分析/indexes/v3_dual_account_promotion.json", {}),
    churnRisk: readJson("k线数据分析/indexes/v3_churn_risk_report.json", {})
  };
}

export function generatePhase19StrategyRedesignDossierJson(input = buildPhase19DossierInput()): Phase19StrategyRedesignDossierJson {
  return {
    dossierId: `phase19_strategy_redesign_${Date.now()}`,
    ...input,
    safetyBoundary: "Research / Backtest / Paper / Testnet-ready / No Live Execution",
    primaryMetric: "HedgeCycle",
    singleLegMetricsStatus: "diagnostic_only",
    noLiveExecution: true,
    forbiddenWordsFound: []
  };
}

export function generatePhase19StrategyRedesignDossierMarkdown(input = generatePhase19StrategyRedesignDossierJson()): string {
  const stability = input.stability ?? {};
  const regime = input.regime ?? {};
  const timeframe = input.timeframe ?? {};
  const robustness = input.robustness ?? {};
  const eligibility = input.eligibility ?? {};
  const promotion = input.promotion ?? {};
  return `# Phase 19 Strategy Redesign Dossier

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Phase 17 Failure Summary
Phase 17 failed under HedgeCycle primary metrics and remains diagnostic history only.

## Phase 18 Repair Delta
Phase 18 reduced cycle count but did not clear expectancy, profit factor, rebate dependency, or failed-breakout blockers.

## Why Strategy Redesign Was Required
The v3 design defaults to no-trade until regime quality, no-rebate survival, minimum edge, failed-breakout safety, exposure, mismatch, and churn gates are all satisfied.

## No-Trade Policy
No-trade and observe-only are valid research outcomes. They are audited separately to avoid hiding weak opportunities.

## Regime Quality Classifier
Only tradable high-quality or small-size regimes can create a simulated HedgeCycle.

## No-Rebate Survival Gate
The 60% rebate remains a cost scenario only. Candidates must survive without relying on rebate as alpha.

## Minimum Edge Gate
Expected edge must clear the full cost and mismatch buffer before a simulated HedgeCycle is created.

## Low-Frequency Selector
The selector reduces low-margin churn and records every filtered opportunity.

## Failed Breakout Hard Blocker v3
Failed-breakout signatures are routed to no-trade or blocked research status.

## Turnover / Churn Risk Controller
Churn risk verdict: ${(input.churnRisk as { verdict?: string }).verdict ?? "unknown"}.

## HedgeCycle Quality Score
Quality scoring is based on regime, no-rebate survival, edge-to-cost, breakout safety, mismatch, exposure, and churn.

## V3 Replay Results
Stability verdict: ${stability.verdict ?? "unknown"}.

## No-Trade Opportunity Audit
No-trade audit is recorded in the isolated kline workspace.

## V3 Stability / Regime / Timeframe
Stability: ${stability.verdict ?? "unknown"}.
Regime: ${regime.verdict ?? "unknown"}.
Timeframe: ${timeframe.verdict ?? "unknown"} with score ${timeframe.consistencyScore ?? "unknown"}.

## V3 Robustness
Verdict: ${robustness.verdict ?? "unknown"}.
Score: ${robustness.totalScore ?? "unknown"}.

## V3 Promotion Decision
Eligibility: ${eligibility.eligibleForExpandedPaperReplay ? "expanded paper replay eligible" : "not eligible"}.
Promotion: ${promotion.verdict ?? "research_only"}.

## Remaining Blockers
${[...(stability.reasons ?? []), ...(robustness.reasons ?? []), ...(eligibility.blockingReasons ?? []), ...(promotion.reasons ?? [])].join(", ") || "none"}

## No Live Execution Notice
This dossier is offline research only and does not authorize exchange connection, credentials, account access, order routing, or automated execution.
`;
}

export function validatePhase19StrategyRedesignDossier(markdown: string): { verdict: "pass" | "blocked"; forbiddenWordsFound: string[] } {
  const forbiddenWordsFound = FORBIDDEN.filter((word) => markdown.includes(word));
  return { verdict: forbiddenWordsFound.length > 0 ? "blocked" : "pass", forbiddenWordsFound };
}

export function writePhase19StrategyRedesignDossier(input = generatePhase19StrategyRedesignDossierJson(), markdownPath = "k线数据分析/dossiers/phase19_strategy_redesign_dossier.md", jsonPath = "k线数据分析/dossiers/phase19_strategy_redesign_dossier.json"): Phase19StrategyRedesignDossierJson {
  const markdown = generatePhase19StrategyRedesignDossierMarkdown(input);
  const validation = validatePhase19StrategyRedesignDossier(markdown);
  const json = { ...input, forbiddenWordsFound: validation.forbiddenWordsFound };
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, markdown);
  writeFileSync(jsonPath, `${JSON.stringify(json, null, 2)}\n`);
  return json;
}
