import { existsSync } from "node:fs";
import type { CandidatePromotionAudit } from "./candidatePromotionAudit.ts";
import type { CandidateRankingArtifact } from "./candidateRankingStore.ts";
import type { FailureMemoryBridgeReport } from "./failureMemoryBridge.ts";
import type { LocalBuildGateStatus } from "./localBuildGate.ts";
import type { MatrixArtifactRecord } from "./matrixResultStore.ts";
import type { PaperReplayArtifact } from "./paperReplayStore.ts";
import type { RealDataGateStatus } from "./realDataGate.ts";
import type { SignalRegistryBridgeReport } from "./signalRegistryBridge.ts";
import type { DatasetManifest } from "./datasetManifest.ts";
import type { SafetyStatus } from "./types.ts";

export interface StrategyLabDossier {
  dossierId: string;
  generatedAt: string;
  safetyStatus: SafetyStatus;
  localBuildGate: LocalBuildGateStatus;
  realDataGate: RealDataGateStatus;
  datasetManifest?: DatasetManifest | undefined;
  strategyVersionId: string;
  featureStoreCoverageSummary: string;
  entryLabSummary: string;
  exitLabSummary: string;
  matrixArtifacts: MatrixArtifactRecord[];
  candidateRankingArtifact?: CandidateRankingArtifact | undefined;
  paperReplayArtifact?: PaperReplayArtifact | undefined;
  signalRegistryBridge: SignalRegistryBridgeReport;
  failureMemoryBridge: FailureMemoryBridgeReport;
  candidatePromotionAudit?: CandidatePromotionAudit | undefined;
  knownLimitations: string[];
  requiredNextActions: string[];
  finalVerdict: "REJECT" | "NEEDS_MORE_DATA" | "OBSERVE_ONLY" | "PAPER_SIMULATION" | "BLOCKED";
}

function line(label: string, value: string | number | boolean): string {
  return `- ${label}: ${String(value)}`;
}

function sanitize(markdown: string): string {
  return markdown.replace(/\b(BUY|SELL|GO LIVE|AUTO TRADE|GUARANTEED PROFIT|REAL EXECUTION READY)\b/gi, "[removed]");
}

export function generateStrategyLabDossierMarkdown(dossier: StrategyLabDossier): string {
  return sanitize([
    "# Hermes Strategy Lab Dossier",
    "",
    "Research / Backtest / Paper / Testnet-ready / No Live Execution",
    "",
    "## Executive Summary",
    `Strategy version ${dossier.strategyVersionId}; finalVerdict=${dossier.finalVerdict}. Offline historical research only.`,
    "",
    "## Safety Boundary",
    line("status", dossier.safetyStatus.status),
    line("blocked", dossier.safetyStatus.blocked),
    line("message", dossier.safetyStatus.message),
    "",
    "## Local Build Gate",
    line("verdict", dossier.localBuildGate.verdict),
    line("frontendBuildVerified", dossier.localBuildGate.frontendBuildVerified),
    line("frontendDevVerified", dossier.localBuildGate.frontendDevVerified),
    "",
    "## Real Data Gate",
    line("verdict", dossier.realDataGate.verdict),
    line("readyForTrialCount", dossier.realDataGate.readyForTrialCount),
    line("readySymbols", dossier.realDataGate.readySymbols.join(",") || "none"),
    "",
    "## Dataset Manifest",
    dossier.datasetManifest ? [
      line("datasetId", dossier.datasetManifest.datasetId),
      line("sourceType", dossier.datasetManifest.sourceType),
      line("promotionCap", dossier.datasetManifest.promotionCap),
      line("rowCount", dossier.datasetManifest.rowCount)
    ].join("\n") : "No real user offline data was provided; all synthetic tests are not evidence of market edge.",
    "",
    "## Strategy Version",
    line("strategyVersionId", dossier.strategyVersionId),
    "",
    "## Feature Store Coverage",
    dossier.featureStoreCoverageSummary,
    "",
    "## Entry Lab",
    dossier.entryLabSummary,
    "",
    "## Exit Lab",
    dossier.exitLabSummary,
    "",
    "## Stoploss Matrix",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "stoploss").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}`).join("\n") || "not_run",
    "",
    "## Takeprofit Matrix",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "takeprofit").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}`).join("\n") || "not_run",
    "",
    "## Trailing Stop Matrix",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "trailing_stop").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}`).join("\n") || "not_run",
    "",
    "## Time Stop Matrix",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "time_stop").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}`).join("\n") || "not_run",
    "",
    "## Position Sizing Lab",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "position_sizing").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}`).join("\n") || "not_run",
    "",
    "## Fee/Rebate Scenario Matrix",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "fee_rebate").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}; 60 percent rebate is a cost scenario, not alpha`).join("\n") || "not_run",
    "",
    "## Fake Breakout Filter Lab",
    dossier.matrixArtifacts.filter((artifact) => artifact.matrixType === "fake_breakout").map((artifact) => `- ${artifact.matrixId}: ${artifact.verdict}`).join("\n") || "not_run",
    "",
    "## Candidate Ranking",
    dossier.candidateRankingArtifact ? `${dossier.candidateRankingArtifact.rankingId}; candidates=${dossier.candidateRankingArtifact.candidateCount}; verdict=${dossier.candidateRankingArtifact.verdict}` : "not_run",
    "",
    "## Paper Replay",
    dossier.paperReplayArtifact ? `${dossier.paperReplayArtifact.replayId}; signals=${dossier.paperReplayArtifact.signalCount}; failures=${dossier.paperReplayArtifact.failureCount}; verdict=${dossier.paperReplayArtifact.verdict}` : "not_run",
    "",
    "## Signal Registry Bridge",
    line("recordedSignalCount", dossier.signalRegistryBridge.recordedSignalCount),
    line("missingSignalCount", dossier.signalRegistryBridge.missingSignalCount),
    line("verdict", dossier.signalRegistryBridge.verdict),
    "",
    "## Failure Memory Bridge",
    line("recordedFailureCount", dossier.failureMemoryBridge.recordedFailureCount),
    line("missingFailureCount", dossier.failureMemoryBridge.missingFailureCount),
    line("verdict", dossier.failureMemoryBridge.verdict),
    "",
    "## Promotion Decision",
    dossier.candidatePromotionAudit ? `${dossier.candidatePromotionAudit.candidateId}; expectedMax=${dossier.candidatePromotionAudit.expectedMaxPromotionLevel}; granted=${dossier.candidatePromotionAudit.grantedPromotionLevel}; verdict=${dossier.candidatePromotionAudit.verdict}` : "not_run",
    "",
    "## Known Limitations",
    ...dossier.knownLimitations.map((item) => `- ${item}`),
    "",
    "## Required Next Actions",
    ...dossier.requiredNextActions.map((item) => `- ${item}`)
  ].join("\n"));
}

export function generateStrategyLabDossierJson(dossier: StrategyLabDossier): string {
  return `${JSON.stringify(dossier, null, 2)}\n`;
}

export function validateStrategyLabDossier(input: { markdown: string; jsonPath?: string }): { verdict: "pass" | "blocked" | "warning"; forbiddenWordsFound: string[]; warnings: string[] } {
  const forbiddenWordsFound = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"].filter((token) => new RegExp(`\\b${token}\\b`, "i").test(input.markdown));
  const warnings = input.jsonPath && !existsSync(input.jsonPath) ? ["json_pair_missing"] : [];
  return { verdict: forbiddenWordsFound.length > 0 ? "blocked" : warnings.length > 0 ? "warning" : "pass", forbiddenWordsFound, warnings };
}
