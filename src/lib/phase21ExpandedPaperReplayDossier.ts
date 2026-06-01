import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Phase21ExpandedReplayReport } from "./phase21ExpandedPaperReplay.ts";

export interface Phase21ExpandedPaperReplayDossier {
  dossierId: string;
  generatedAt: string;
  noLiveExecution: true;
  report: Phase21ExpandedReplayReport | Record<string, never>;
  forbiddenWordsFound: string[];
}

const FORBIDDEN = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"];

function readReport(path = "k线数据分析/indexes/phase21_expanded_paper_replay_report.json"): Phase21ExpandedReplayReport | Record<string, never> {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as Phase21ExpandedReplayReport : {};
}

export function generatePhase21ExpandedPaperReplayDossierJson(): Phase21ExpandedPaperReplayDossier {
  return {
    dossierId: `phase21_expanded_paper_replay_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    noLiveExecution: true,
    report: readReport(),
    forbiddenWordsFound: []
  };
}

export function generatePhase21ExpandedPaperReplayDossierMarkdown(input = generatePhase21ExpandedPaperReplayDossierJson()): string {
  const report = input.report as Partial<Phase21ExpandedReplayReport>;
  return `# Phase 21 Expanded Dual-Account Paper Replay Validation

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 21 expands offline public Kline validation for the dual-account HedgeCycle research system. BTCUSDT and ETHUSDT 15m remain the primary replay scope; 5m remains diagnostic only.

## Safety Boundary
No exchange login, no credentials, no account access, no private endpoint, no order routing, and no automated execution.

## Expanded Public Kline Plan
The plan prioritizes BTCUSDT/ETHUSDT 15m multi-month public files in the isolated kline workspace. Failed downloads are warnings and never replaced with synthetic data.

## Batch Normalization and Version Locks
Normalized datasets, metadata, dataset manifests, and version locks remain inside k线数据分析/.

## Expanded Dual-Account Replay
Replay count: ${report.replayIndex?.replayCount ?? 0}.
Primary datasets: ${report.primaryDatasetCount ?? 0}.
Diagnostic datasets: ${report.diagnosticDatasetCount ?? 0}.

## HedgeCycle Journal
Primary HedgeCycle count: ${report.primaryCycleCount ?? 0}.
Diagnostic HedgeCycle count: ${report.diagnosticCycleCount ?? 0}.

## Combined Equity
Account A, Account B, and combined equity curves are saved as replay artifacts.

## Exposure Series
Hedge ratio, net exposure, and gross exposure series are saved as replay artifacts.

## Mismatch Events
Leg mismatch events are saved for each replay.

## No-Trade Audit
No-trade verdict: ${report.noTradeAudit?.verdict ?? "unknown"}.

## Rebate Dependency Audit
Rebate dependency remains a cost audit only and is not treated as alpha.

## Churn Risk Audit
Churn verdict: ${report.churnRiskAudit?.verdict ?? "unknown"}.

## Expanded Stability
Stability: ${report.stability?.verdict ?? "unknown"} score ${report.stability?.stabilityScore ?? "unknown"}.

## Expanded Regime
Regime: ${report.regime?.verdict ?? "unknown"}.

## Expanded Timeframe
Timeframe: ${report.timeframe?.verdict ?? "unknown"} score ${report.timeframe?.consistencyScore ?? "unknown"}.

## Expanded Robustness
Robustness: ${report.robustness?.verdict ?? "unknown"} score ${report.robustness?.totalScore ?? "unknown"}.

## Expanded Paper Replay Eligibility
Eligible for expanded offline paper replay: ${report.eligibility?.eligibleForExpandedPaperReplay ? "true" : "false"}.

## Promotion Decision
Promotion: ${report.promotion?.verdict ?? "research_only"}.

## Required Next Actions
Continue offline research until stability, regime, churn, no-rebate survival, human review, and governance checks all pass.

## No Live Execution Notice
This dossier does not authorize testnet connection, mainnet connection, API key use, account access, order placement, or automated execution.
`;
}

export function validatePhase21ExpandedPaperReplayDossier(markdown: string): { verdict: "pass" | "blocked"; forbiddenWordsFound: string[] } {
  const forbiddenWordsFound = FORBIDDEN.filter((word) => markdown.includes(word));
  return { verdict: forbiddenWordsFound.length > 0 ? "blocked" : "pass", forbiddenWordsFound };
}

export function writePhase21ExpandedPaperReplayDossier(json = generatePhase21ExpandedPaperReplayDossierJson(), markdownPath = "k线数据分析/dossiers/phase21_expanded_paper_replay_dossier.md", jsonPath = "k线数据分析/dossiers/phase21_expanded_paper_replay_dossier.json"): Phase21ExpandedPaperReplayDossier {
  const markdown = generatePhase21ExpandedPaperReplayDossierMarkdown(json);
  const validation = validatePhase21ExpandedPaperReplayDossier(markdown);
  const output = { ...json, forbiddenWordsFound: validation.forbiddenWordsFound };
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, markdown);
  writeFileSync(jsonPath, `${JSON.stringify(output, null, 2)}\n`);
  return output;
}

