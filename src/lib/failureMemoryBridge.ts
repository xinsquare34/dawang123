import { recordFailure, summarizeFailureCategories, type FailureMemory } from "./failureMemoryBank.ts";
import type { FakeBreakoutFilterResult } from "./fakeBreakoutFilterLab.ts";
import type { PaperReplayResult } from "./paperReplayClock.ts";
import type { StrategyCandidate } from "./strategyCandidateRanking.ts";

export interface FailureMemoryBridgeReport {
  expectedFailureCount: number;
  recordedFailureCount: number;
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
  missingFailureCount: number;
  verdict: "pass" | "warning" | "blocked";
  warnings: string[];
}

function severitySummary(failures: FailureMemory[]): Record<string, number> {
  const summary: Record<string, number> = {};
  for (const failure of failures) summary[failure.severity] = (summary[failure.severity] ?? 0) + 1;
  return summary;
}

export function validateFailureMemoryCoverage(input: { expectedFailureCount: number; recordedFailures: FailureMemory[] }): FailureMemoryBridgeReport {
  const missingFailureCount = Math.max(0, input.expectedFailureCount - input.recordedFailures.length);
  const criticalOpen = input.recordedFailures.some((failure) => failure.severity === "critical" && failure.status === "open");
  return {
    expectedFailureCount: input.expectedFailureCount,
    recordedFailureCount: input.recordedFailures.length,
    byCategory: summarizeFailureCategories(input.recordedFailures),
    bySeverity: severitySummary(input.recordedFailures),
    missingFailureCount,
    verdict: missingFailureCount > 0 || criticalOpen ? "warning" : "pass",
    warnings: [
      ...(missingFailureCount > 0 ? ["missing_failure_records"] : []),
      ...(criticalOpen ? ["critical_failure_requires_human_review"] : [])
    ]
  };
}

export function bridgeReplayFailuresToMemory(replay: PaperReplayResult): FailureMemoryBridgeReport {
  return validateFailureMemoryCoverage({ expectedFailureCount: replay.failureMemories.length, recordedFailures: replay.failureMemories });
}

export function bridgeCandidateFailuresToMemory(input: {
  candidates: StrategyCandidate[];
  datasetId: string;
  strategyVersionId: string;
  strategyName: string;
  path?: string;
}): FailureMemory[] {
  const failures: FailureMemory[] = [];
  for (const candidate of input.candidates) {
    for (const reason of candidate.downgradeReasons) {
      if (!["rebate_dependency_high", "execution_fragile", "risk_budget_breach"].includes(reason)) continue;
      failures.push(recordFailure({
        strategyName: input.strategyName,
        strategyVersionId: input.strategyVersionId,
        datasetId: input.datasetId,
        failureCategory: reason === "rebate_dependency_high" ? "rebate_dependency" : reason === "execution_fragile" ? "execution_delay" : "tca_fragile",
        severity: reason === "risk_budget_breach" ? "high" : "medium",
        description: `Candidate ${candidate.candidateId} downgraded for ${reason}.`,
        evidence: [`score=${candidate.scoreComponents.totalScore}`],
        recommendedRuleUpdate: "review candidate ranking inputs before further paper replay",
        blockedRegimes: [],
        linkedArtifacts: [],
        path: input.path
      }));
    }
  }
  return failures;
}

export function bridgeFakeBreakoutFailuresToMemory(input: {
  result: FakeBreakoutFilterResult;
  datasetId: string;
  strategyVersionId: string;
  strategyName: string;
  path?: string;
}): FailureMemory[] {
  if (input.result.rejectedBreakouts === 0) return [];
  return [recordFailure({
    strategyName: input.strategyName,
    strategyVersionId: input.strategyVersionId,
    datasetId: input.datasetId,
    failureCategory: "fake_breakout",
    severity: input.result.falsePositiveEstimate > 0.5 ? "high" : "medium",
    description: "Fake breakout filter rejected offline breakout observations.",
    evidence: [`rejected=${input.result.rejectedBreakouts}`, `avoidedLoss=${input.result.avoidedLossEstimate}`],
    recommendedRuleUpdate: "review wick, retest, spread, and continuation thresholds",
    blockedRegimes: ["failed_breakout"],
    linkedArtifacts: [],
    path: input.path
  })];
}

export function summarizeFailureMemoryBridge(report: FailureMemoryBridgeReport): string {
  return `expected=${report.expectedFailureCount}; recorded=${report.recordedFailureCount}; missing=${report.missingFailureCount}; verdict=${report.verdict}`;
}
