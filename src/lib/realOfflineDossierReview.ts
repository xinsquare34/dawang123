import { existsSync, readFileSync } from "node:fs";
import { computeArtifactHash } from "./artifactStore.ts";

export interface RealOfflineDossierReview {
  dossierPath: string;
  jsonPath: string;
  hasMarkdown: boolean;
  hasJson: boolean;
  containsSafetySection: boolean;
  containsDatasetManifest: boolean;
  containsDataLineage: boolean;
  containsExperiment: boolean;
  containsRun: boolean;
  containsTCA: boolean;
  containsSlippageSensitivity: boolean;
  containsRebateSensitivity: boolean;
  containsPromotionDecision: boolean;
  containsNoInvestmentAdviceNotice: boolean;
  forbiddenWordsFound: string[];
  hashVerified: boolean;
  verdict: "PASS" | "WARNING" | "BLOCKED";
}

const FORBIDDEN_DOSSIER_TERMS = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"] as const;

function contains(text: string, pattern: string): boolean {
  return text.toLowerCase().includes(pattern.toLowerCase());
}

export function reviewRealOfflineDossier(input: {
  dossierPath: string;
  jsonPath: string;
  expectedMarkdownHash?: string;
  expectedJsonHash?: string;
}): RealOfflineDossierReview {
  const hasMarkdown = existsSync(input.dossierPath);
  const hasJson = existsSync(input.jsonPath);
  const markdown = hasMarkdown ? readFileSync(input.dossierPath, "utf8") : "";
  const json = hasJson ? readFileSync(input.jsonPath, "utf8") : "";
  const combined = `${markdown}\n${json}`;
  const forbiddenWordsFound = FORBIDDEN_DOSSIER_TERMS.filter((term) => contains(combined, term));
  const hashVerified =
    (!input.expectedMarkdownHash || (hasMarkdown && computeArtifactHash(markdown) === input.expectedMarkdownHash)) &&
    (!input.expectedJsonHash || (hasJson && computeArtifactHash(json) === input.expectedJsonHash));
  const review: RealOfflineDossierReview = {
    dossierPath: input.dossierPath,
    jsonPath: input.jsonPath,
    hasMarkdown,
    hasJson,
    containsSafetySection: contains(markdown, "## Safety Boundary"),
    containsDatasetManifest: contains(markdown, "## Dataset Manifest"),
    containsDataLineage: contains(markdown, "## Data Lineage"),
    containsExperiment: contains(markdown, "## Experiment Registry"),
    containsRun: contains(markdown, "runId"),
    containsTCA: contains(markdown, "## TCA"),
    containsSlippageSensitivity: contains(markdown, "## Slippage Sensitivity"),
    containsRebateSensitivity: contains(markdown, "## Rebate Sensitivity"),
    containsPromotionDecision: contains(markdown, "## Promotion Decision"),
    containsNoInvestmentAdviceNotice: contains(markdown, "not investment advice") || contains(markdown, "not live trading"),
    forbiddenWordsFound,
    hashVerified,
    verdict: "PASS"
  };
  const missingRequiredSection = !review.containsSafetySection || !review.containsDatasetManifest || !review.containsDataLineage || !review.containsExperiment || !review.containsRun || !review.containsTCA || !review.containsSlippageSensitivity || !review.containsRebateSensitivity || !review.containsPromotionDecision;
  review.verdict = forbiddenWordsFound.length > 0 || !hashVerified ? "BLOCKED" : !hasMarkdown || !hasJson || missingRequiredSection || !review.containsNoInvestmentAdviceNotice ? "WARNING" : "PASS";
  return review;
}
