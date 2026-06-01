import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateInstitutionalResearchDossierJson, generateInstitutionalResearchDossierMarkdown, type InstitutionalResearchDossier } from "./report.ts";
import { validateSafetyBoundary } from "./safety.ts";
import type { BatchJudgmentReport } from "./batchJudge.ts";
import type { DatasetManifest } from "./datasetManifest.ts";
import type { ExperimentRecord } from "./experimentRegistry.ts";
import type { PromotionDecision } from "./promotionGate.ts";
import type { TCAReport } from "./tca.ts";

export interface ExportedMarkdownReport {
  filename: string;
  markdown: string;
  linkedExperimentIds: string[];
  linkedDatasetIds: string[];
  linkedStrategyVersions: string[];
}

export interface ExportedDossierPaths {
  markdownPath: string;
  jsonPath: string;
}

function sanitize(markdown: string): string {
  return markdown.replace(/\b(BUY|SELL|GO LIVE|AUTO TRADE)\b/g, "[PROHIBITED_RECOMMENDATION_REMOVED]");
}

function frontMatter(input: {
  title: string;
  linkedExperimentIds?: string[];
  linkedDatasetIds?: string[];
  linkedStrategyVersions?: string[];
}): string[] {
  const safety = validateSafetyBoundary();
  return [
    `# ${input.title}`,
    "",
    `- generatedAt: ${new Date().toISOString()}`,
    `- linkedExperimentIds: ${(input.linkedExperimentIds ?? []).join(",") || "none"}`,
    `- linkedDatasetIds: ${(input.linkedDatasetIds ?? []).join(",") || "none"}`,
    `- linkedStrategyVersions: ${(input.linkedStrategyVersions ?? []).join(",") || "none"}`,
    `- safetyStatus: ${safety.status}`,
    `- noRealExecution: true`,
    ""
  ];
}

export function exportExperimentSummaryMarkdown(experiments: ExperimentRecord[]): ExportedMarkdownReport {
  const linkedDatasetIds = [...new Set(experiments.flatMap((experiment) => experiment.datasetIds))];
  const markdown = sanitize([
    ...frontMatter({
      title: "Experiment Summary",
      linkedExperimentIds: experiments.map((experiment) => experiment.experimentId),
      linkedDatasetIds,
      linkedStrategyVersions: experiments.map((experiment) => experiment.strategyVersion)
    }),
    "## Experiments",
    ...experiments.map((experiment) => `- ${experiment.experimentId}: ${experiment.strategyName}@${experiment.strategyVersion} ${experiment.verdict}`)
  ].join("\n"));
  return { filename: "experiment_summary.md", markdown, linkedExperimentIds: experiments.map((experiment) => experiment.experimentId), linkedDatasetIds, linkedStrategyVersions: experiments.map((experiment) => experiment.strategyVersion) };
}

export function exportBatchJudgmentMarkdown(report: BatchJudgmentReport): ExportedMarkdownReport {
  const markdown = sanitize([
    ...frontMatter({ title: "Batch Judgment Summary" }),
    "## Summary",
    `- datasetCount: ${report.datasetCount}`,
    `- strategyCount: ${report.strategyCount}`,
    `- passedCount: ${report.passedCount}`,
    `- rejectedCount: ${report.rejectedCount}`,
    `- observeOnlyCount: ${report.observeOnlyCount}`
  ].join("\n"));
  return { filename: "batch_judgment_summary.md", markdown, linkedExperimentIds: [], linkedDatasetIds: [], linkedStrategyVersions: [] };
}

export function exportPromotionSummaryMarkdown(decisions: PromotionDecision[]): ExportedMarkdownReport {
  const markdown = sanitize([
    ...frontMatter({ title: "Promotion Summary" }),
    "## Decisions",
    ...decisions.map((decision) => `- requested=${decision.requestedLevel} granted=${decision.grantedLevel} cap=${decision.capReason}`)
  ].join("\n"));
  return { filename: "promotion_summary.md", markdown, linkedExperimentIds: [], linkedDatasetIds: [], linkedStrategyVersions: [] };
}

export function exportTcaSummaryMarkdown(reports: TCAReport[]): ExportedMarkdownReport {
  const markdown = sanitize([
    ...frontMatter({ title: "TCA Summary" }),
    "## TCA Reports",
    ...reports.map((report, index) => `- tca_${index}: verdict=${report.verdict} totalCost=${report.totalCost}`)
  ].join("\n"));
  return { filename: "tca_summary.md", markdown, linkedExperimentIds: [], linkedDatasetIds: [], linkedStrategyVersions: [] };
}

export function exportDatasetManifestMarkdown(manifests: DatasetManifest[]): ExportedMarkdownReport {
  const markdown = sanitize([
    ...frontMatter({ title: "Dataset Manifest Summary", linkedDatasetIds: manifests.map((manifest) => manifest.datasetId) }),
    "## Datasets",
    ...manifests.map((manifest) => `- ${manifest.datasetId}: ${manifest.sourceType} ${manifest.provenanceStatus} cap=${manifest.promotionCap}`)
  ].join("\n"));
  return { filename: "dataset_manifest_summary.md", markdown, linkedExperimentIds: [], linkedDatasetIds: manifests.map((manifest) => manifest.datasetId), linkedStrategyVersions: [] };
}

export function writeExportedMarkdownReports(reports: ExportedMarkdownReport[], outputDir = "data/research/exports"): string[] {
  mkdirSync(outputDir, { recursive: true });
  return reports.map((report) => {
    const path = join(outputDir, report.filename);
    writeFileSync(path, report.markdown);
    return path;
  });
}

export function exportInstitutionalResearchDossierFiles(input: {
  dossier: InstitutionalResearchDossier;
  outputDir?: string;
  basename?: string;
}): ExportedDossierPaths {
  const outputDir = input.outputDir ?? "data/research/exports";
  mkdirSync(outputDir, { recursive: true });
  const base = input.basename ?? input.dossier.dossierId;
  const markdownPath = join(outputDir, `${base}.md`);
  const jsonPath = join(outputDir, `${base}.json`);
  writeFileSync(markdownPath, generateInstitutionalResearchDossierMarkdown(input.dossier));
  writeFileSync(jsonPath, generateInstitutionalResearchDossierJson(input.dossier));
  return { markdownPath, jsonPath };
}
