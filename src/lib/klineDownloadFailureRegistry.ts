import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";

export interface KlineDownloadFailure {
  failureId: string;
  sourceId: string;
  symbol: string;
  interval: string;
  month: string;
  attemptedUrl: string;
  failedAt: string;
  errorType: "network" | "http" | "extract" | "unknown" | "skipped";
  errorMessage: string;
  retryCount: number;
  finalStatus: "failed" | "skipped_existing" | "recovered";
  nextAction: string;
}

export interface KlineDownloadFailureRegistry {
  generatedAt: string;
  failureCount: number;
  failures: KlineDownloadFailure[];
  warnings: string[];
}

export function classifyDownloadError(message: string): KlineDownloadFailure["errorType"] {
  const lower = message.toLowerCase();
  if (lower.includes("skipped")) return "skipped";
  if (lower.includes("download_failed") || lower.includes("404") || lower.includes("403")) return "http";
  if (lower.includes("fetch") || lower.includes("network")) return "network";
  if (lower.includes("extract")) return "extract";
  return "unknown";
}

export function createKlineDownloadFailure(input: Omit<KlineDownloadFailure, "failureId" | "failedAt" | "errorType" | "nextAction">): KlineDownloadFailure {
  const errorType = classifyDownloadError(input.errorMessage);
  return {
    ...input,
    failureId: `kline_failure_${input.symbol}_${input.interval}_${input.month}_${Math.abs(input.errorMessage.length * 131).toString(16)}`,
    failedAt: new Date().toISOString(),
    errorType,
    nextAction: input.finalStatus === "skipped_existing" ? "verify existing local file hash" : "retry public static download later or reduce batch size"
  };
}

export function buildKlineDownloadFailureRegistry(failures: KlineDownloadFailure[]): KlineDownloadFailureRegistry {
  return {
    generatedAt: new Date().toISOString(),
    failureCount: failures.filter((failure) => failure.finalStatus === "failed").length,
    failures,
    warnings: failures.length > 0 ? ["some_public_kline_downloads_did_not_complete"] : []
  };
}

export function saveKlineDownloadFailureRegistry(registry: KlineDownloadFailureRegistry, projectRoot = "."): string {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_download_failures.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(registry, null, 2)}\n`);
  return path;
}

export function loadKlineDownloadFailureRegistry(projectRoot = "."): KlineDownloadFailureRegistry | null {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_download_failures.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as KlineDownloadFailureRegistry;
}
