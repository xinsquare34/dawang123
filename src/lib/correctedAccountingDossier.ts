import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { AccountingStaleArtifactReport } from "./accountingStaleArtifactMarker.ts";
import type { CorrectedHedgeCycleMetricsReport, CorrectedPromotionReport, CorrectedRobustnessReport } from "./correctedHedgeCycleMetrics.ts";
import type { HedgeCycleAccountingIntegrityAudit } from "./hedgeCycleAccountingIntegrityAudit.ts";
import type { LocalEngineeringClosureReport } from "./localEngineeringClosure.ts";
import type { ProfitFactorIntegrityReport } from "./profitFactorIntegrity.ts";

export interface CorrectedAccountingDossierJson {
  generatedAt: string;
  title: "Phase 30-A Corrected Accounting Dossier";
  profitFactorIntegrity: ProfitFactorIntegrityReport;
  hedgeCycleAccounting: HedgeCycleAccountingIntegrityAudit;
  staleArtifacts: AccountingStaleArtifactReport;
  correctedMetrics: CorrectedHedgeCycleMetricsReport;
  correctedRobustness: CorrectedRobustnessReport;
  correctedPromotion: CorrectedPromotionReport;
  localEngineeringClosure: LocalEngineeringClosureReport;
  noLiveExecution: true;
}

export function generateCorrectedAccountingDossierMarkdown(input: CorrectedAccountingDossierJson): string {
  return `# Phase 30-A Corrected Accounting Dossier

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
Phase 30-A pauses new strategy work and corrects accounting integrity. Profit factor is valid only when the HedgeCycle loss denominator is observed. Missing denominator is a sample limitation and cannot support promotion.

## Profit Factor Integrity
- Scope: ${input.profitFactorIntegrity.scope}
- Cycle count: ${input.profitFactorIntegrity.cycleCount}
- Winning cycles: ${input.profitFactorIntegrity.winningCycleCount}
- Losing cycles: ${input.profitFactorIntegrity.losingCycleCount}
- Profit factor net: ${input.profitFactorIntegrity.profitFactorNet ?? "null"}
- Denominator observed: ${String(input.profitFactorIntegrity.denominatorObserved)}
- Verdict: ${input.profitFactorIntegrity.verdict}
- Warnings: ${input.profitFactorIntegrity.warnings.join(", ") || "none"}

## HedgeCycle Accounting Integrity
- Audited cycles: ${input.hedgeCycleAccounting.auditedCycleCount}
- Issue count: ${input.hedgeCycleAccounting.issueCount}
- Blocked issues: ${input.hedgeCycleAccounting.blockedIssueCount}
- Verdict: ${input.hedgeCycleAccounting.verdict}

## Stale Accounting Artifacts
- Stale count: ${input.staleArtifacts.staleCount}
- Replacement artifact: k线数据分析/dossiers/phase30a_corrected_accounting_dossier.md
- Status: old affected artifacts remain available as diagnostic-only records.

## Corrected Metrics
- Expectancy net: ${input.correctedMetrics.correctedMetrics.hedgeCycleExpectancyNet}
- Profit factor net: ${input.correctedMetrics.correctedMetrics.hedgeCycleProfitFactorNet ?? "null"}
- Accounting status: ${input.correctedMetrics.accountingStatus}

## Corrected Robustness
- Total score: ${input.correctedRobustness.totalScore}
- Verdict: ${input.correctedRobustness.verdict}
- Reasons: ${input.correctedRobustness.reasons.join(", ") || "none"}

## Corrected Promotion
- Max allowed stage: ${input.correctedPromotion.maxAllowedStage}
- Testnet allowed: ${String(input.correctedPromotion.testnetAllowed)}
- Live allowed: ${String(input.correctedPromotion.liveAllowed)}
- API allowed: ${String(input.correctedPromotion.apiAllowed)}

## Local Engineering Closure
- Node: ${input.localEngineeringClosure.nodeVersion ?? "missing"}
- npm: ${input.localEngineeringClosure.npmVersion ?? "missing"}
- Frontend build verified: ${String(input.localEngineeringClosure.frontendBuildVerified)}
- Frontend dev verified: ${String(input.localEngineeringClosure.frontendDevVerified)}
- Verdict: ${input.localEngineeringClosure.verdict}

## Required Next Actions
- Observe a real loss denominator before relying on profit factor.
- Keep affected legacy artifacts diagnostic-only.
- Complete frontend build/dev verification with npm.
- Keep API, testnet connection, order placement, and live execution forbidden.

## No Live Execution Notice
This dossier does not authorize exchange connection, credential storage, account access, order placement, automated execution, testnet connection, or mainnet operation.
`;
}

export function writeCorrectedAccountingDossier(input: CorrectedAccountingDossierJson, markdownPath = "k线数据分析/dossiers/phase30a_corrected_accounting_dossier.md", jsonPath = "k线数据分析/dossiers/phase30a_corrected_accounting_dossier.json"): CorrectedAccountingDossierJson {
  mkdirSync(dirname(markdownPath), { recursive: true });
  writeFileSync(markdownPath, generateCorrectedAccountingDossierMarkdown(input));
  writeFileSync(jsonPath, `${JSON.stringify(input, null, 2)}\n`);
  return input;
}
