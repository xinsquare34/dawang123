import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface Phase20ResearchPassDossier {
  dossierId: string;
  generatedAt: string;
  noLiveExecution: true;
  primaryTimeframe: "15m";
  diagnosticTimeframe: "5m";
  researchPassReaudit: unknown;
  forbiddenWordsFound: string[];
}

const FORBIDDEN = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"];

function readJson(path: string): unknown {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
}

export function generatePhase20ResearchPassDossierJson(): Phase20ResearchPassDossier {
  return {
    dossierId: `phase20_research_pass_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    noLiveExecution: true,
    primaryTimeframe: "15m",
    diagnosticTimeframe: "5m",
    researchPassReaudit: readJson("k线数据分析/indexes/phase20_research_pass_reaudit.json"),
    forbiddenWordsFound: []
  };
}

export function generatePhase20ResearchPassDossierMarkdown(input = generatePhase20ResearchPassDossierJson()): string {
  const report = input.researchPassReaudit as { verdict?: string; stability?: { verdict?: string; stabilityScore?: number }; regime?: { verdict?: string; blockedRegimes?: string[] }; timeframe?: { verdict?: string; consistencyScore?: number }; robustness?: { verdict?: string; totalScore?: number }; eligibility?: { eligibleForExpandedPaperReplay?: boolean; blockingReasons?: string[] }; promotion?: { verdict?: string }; primaryCycleCount?: number; diagnosticCycleCount?: number };
  return `# Phase 20 Dual-Account Hedge Research Pass Dossier

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 20 repairs Research Pass only. BTCUSDT/ETHUSDT 15m are primary. BTCUSDT/ETHUSDT 5m are diagnostic-only.

## Safety Boundary
No exchange connection, no credentials, no account access, no order routing, and no automated execution.

## Phase 19 Failure Attribution
Phase 19 failed because stability and regime remained below institutional threshold, churn was extreme, and failed-breakout handling required a full no-trade gate.

## 15m-First Selector
15m is the primary research timeframe. 5m is kept as diagnostic evidence and cannot promote a candidate.

## Anti-Churn Gate
The anti-churn gate enforces cooldown and turnover-to-edge limits before a simulated HedgeCycle can exist.

## No-Rebate Edge Expansion
Every primary HedgeCycle must clear an expanded no-rebate cost buffer before rebate is considered.

## Failed Breakout Full No-Trade
High-risk failed-breakout signatures are routed to no-trade or blocked research state.

## HedgeCycle Exit v4
Exit v4 uses HedgeCycle-level takeprofit, loss-tail cut, no-progress exit, and time stop.

## Profit Factor Repair Lab
Primary cycle count: ${report.primaryCycleCount ?? 0}.

## Loss Tail Reduction Lab
Loss tails remain a research target until primary stability is pass.

## Replay Results
Diagnostic cycle count: ${report.diagnosticCycleCount ?? 0}.

## Research Pass Re-Audit
Verdict: ${report.verdict ?? "unknown"}.

## Stability / Regime / Timeframe
Stability: ${report.stability?.verdict ?? "unknown"} score ${report.stability?.stabilityScore ?? "unknown"}.
Regime: ${report.regime?.verdict ?? "unknown"}.
Timeframe: ${report.timeframe?.verdict ?? "unknown"} score ${report.timeframe?.consistencyScore ?? "unknown"}.

## Robustness / Eligibility / Promotion
Robustness: ${report.robustness?.verdict ?? "unknown"} score ${report.robustness?.totalScore ?? "unknown"}.
Expanded paper replay eligibility: ${report.eligibility?.eligibleForExpandedPaperReplay ? "true" : "false"}.
Promotion: ${report.promotion?.verdict ?? "research_only"}.

## Required Next Actions
Keep research-only unless stability, regime, churn, no-rebate, and human review all pass.

## No Live Execution Notice
This report does not authorize testnet, mainnet, API key use, account access, order placement, or automated execution.
`;
}

export function validatePhase20ResearchPassDossier(markdown: string): { verdict: "pass" | "blocked"; forbiddenWordsFound: string[] } {
  const forbiddenWordsFound = FORBIDDEN.filter((word) => markdown.includes(word));
  return { verdict: forbiddenWordsFound.length > 0 ? "blocked" : "pass", forbiddenWordsFound };
}

export function writePhase20ResearchPassDossier(json = generatePhase20ResearchPassDossierJson(), markdownPath = "k线数据分析/dossiers/phase20_research_pass_dossier.md", jsonPath = "k线数据分析/dossiers/phase20_research_pass_dossier.json"): Phase20ResearchPassDossier {
  const markdown = generatePhase20ResearchPassDossierMarkdown(json);
  const validation = validatePhase20ResearchPassDossier(markdown);
  const output = { ...json, forbiddenWordsFound: validation.forbiddenWordsFound };
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, markdown);
  writeFileSync(jsonPath, `${JSON.stringify(output, null, 2)}\n`);
  return output;
}
