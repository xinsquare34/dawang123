import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createHash } from "node:crypto";
import type { DataQualityReport, OHLCVBar } from "./types.ts";
import type { OfflineSchemaType } from "./offlineMarketData.ts";

export type DatasetSourceType = "synthetic" | "user_offline" | "unknown";
export type ProvenanceStatus = "valid" | "weak" | "missing";
export type DatasetPromotionCap = "L3_WALK_FORWARD_PASS" | "L4_COST_STRESS_PASS" | "L5_PAPER_CANDIDATE" | "L7_LIVE_PROHIBITED_IN_MVP";

export interface DatasetManifest {
  datasetId: string;
  filename: string;
  sha256: string;
  rowCount: number;
  symbol: string;
  timeframe: string;
  sourceLabel: string;
  sourceType: DatasetSourceType;
  exchangeLabel: string;
  createdAt: string;
  importedAt: string;
  startTime: number | null;
  endTime: number | null;
  schemaType: OfflineSchemaType;
  dataQualityScore: number;
  regimeCoverageSummary: string;
  provenanceStatus: ProvenanceStatus;
  promotionCap: DatasetPromotionCap;
  warnings: string[];
}

interface DatasetManifestStore {
  manifests: DatasetManifest[];
}

function readStore(path = "data/research/datasets.json"): DatasetManifestStore {
  if (!existsSync(path)) return { manifests: [] };
  return JSON.parse(readFileSync(path, "utf8")) as DatasetManifestStore;
}

function writeStore(store: DatasetManifestStore, path = "data/research/datasets.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function computeDatasetHash(rowsOrContent: OHLCVBar[] | string): string {
  const content = typeof rowsOrContent === "string" ? rowsOrContent : JSON.stringify(rowsOrContent);
  return createHash("sha256").update(content).digest("hex");
}

export function validateDatasetProvenance(input: { sourceType: DatasetSourceType; sourceLabel?: string | undefined; exchangeLabel?: string | undefined }): ProvenanceStatus {
  if (input.sourceType === "synthetic") return "valid";
  if (input.sourceType === "user_offline" && input.sourceLabel && input.sourceLabel !== "unknown" && input.exchangeLabel && input.exchangeLabel !== "unknown") return "valid";
  if (input.sourceType === "user_offline" && input.sourceLabel && input.sourceLabel !== "unknown") return "weak";
  return "missing";
}

export function derivePromotionCapFromDataset(input: {
  sourceType: DatasetSourceType;
  provenanceStatus: ProvenanceStatus;
  hasOutOfSample?: boolean | undefined;
  costStressPassed?: boolean | undefined;
  insufficientHistory?: boolean | undefined;
}): DatasetPromotionCap {
  if (input.sourceType === "synthetic") return "L3_WALK_FORWARD_PASS";
  if (input.insufficientHistory) return "L3_WALK_FORWARD_PASS";
  if (input.sourceType === "user_offline" && input.provenanceStatus !== "valid") return "L3_WALK_FORWARD_PASS";
  if (input.sourceType === "user_offline" && input.provenanceStatus === "valid" && (!input.hasOutOfSample || !input.costStressPassed)) return "L4_COST_STRESS_PASS";
  if (input.sourceType === "user_offline" && input.provenanceStatus === "valid" && input.hasOutOfSample && input.costStressPassed) return "L5_PAPER_CANDIDATE";
  return "L3_WALK_FORWARD_PASS";
}

export function createDatasetManifest(input: {
  datasetId: string;
  filename: string;
  rows: OHLCVBar[];
  symbol: string;
  timeframe: string;
  sourceLabel: string;
  sourceType: DatasetSourceType;
  exchangeLabel?: string | undefined;
  schemaType: OfflineSchemaType;
  dataQualityReport: DataQualityReport;
  regimeCoverageSummary?: string | undefined;
  hasOutOfSample?: boolean | undefined;
  costStressPassed?: boolean | undefined;
  insufficientHistory?: boolean | undefined;
  warnings?: string[] | undefined;
  manifestPath?: string | undefined;
  persist?: boolean | undefined;
}): DatasetManifest {
  const provenanceStatus = validateDatasetProvenance({ sourceType: input.sourceType, sourceLabel: input.sourceLabel, exchangeLabel: input.exchangeLabel });
  const promotionCap = derivePromotionCapFromDataset({
    sourceType: input.sourceType,
    provenanceStatus,
    hasOutOfSample: input.hasOutOfSample,
    costStressPassed: input.costStressPassed,
    insufficientHistory: input.insufficientHistory
  });
  const manifest: DatasetManifest = {
    datasetId: input.datasetId,
    filename: input.filename,
    sha256: computeDatasetHash(input.rows),
    rowCount: input.rows.length,
    symbol: input.symbol,
    timeframe: input.timeframe,
    sourceLabel: input.sourceLabel,
    sourceType: input.sourceType,
    exchangeLabel: input.exchangeLabel ?? "unknown",
    createdAt: new Date().toISOString(),
    importedAt: new Date().toISOString(),
    startTime: input.dataQualityReport.startTime,
    endTime: input.dataQualityReport.endTime,
    schemaType: input.schemaType,
    dataQualityScore: input.dataQualityReport.dataCompletenessScore,
    regimeCoverageSummary: input.regimeCoverageSummary ?? "not_labeled",
    provenanceStatus,
    promotionCap,
    warnings: input.warnings ?? []
  };
  if (input.persist !== false) {
    const store = readStore(input.manifestPath);
    const index = store.manifests.findIndex((item) => item.datasetId === manifest.datasetId);
    if (index >= 0) store.manifests[index] = manifest;
    else store.manifests.push(manifest);
    writeStore(store, input.manifestPath);
  }
  return manifest;
}

export function listDatasetManifests(manifestPath?: string): DatasetManifest[] {
  return readStore(manifestPath).manifests;
}
