import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";

export interface AccountingStaleArtifact {
  artifactPath: string;
  sha256: string;
  staleReason: "profit_factor_denominator_missing" | "legacy_profit_factor_claim" | "corrected_accounting_required";
  replacementArtifact: string;
  status: "stale" | "diagnostic_only" | "superseded";
}

export interface AccountingStaleArtifactReport {
  generatedAt: string;
  artifactCount: number;
  staleCount: number;
  artifacts: AccountingStaleArtifact[];
  verdict: "pass" | "warning";
  noLiveExecution: true;
}

function walk(root: string): string[] {
  if (!existsSync(root)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...walk(path));
    else if (path.endsWith(".json") || path.endsWith(".md")) out.push(path);
  }
  return out;
}

function classify(text: string): AccountingStaleArtifact["staleReason"] | null {
  if (/profit[_ -]?factor[_ -]?loss[_ -]?denominator[_ -]?(missing|still_missing)/i.test(text)) return "profit_factor_denominator_missing";
  if (/"hedgeCycleProfitFactorNet"\s*:\s*null/.test(text) || /Profit factor net:\s*null/i.test(text)) return "profit_factor_denominator_missing";
  if (/profitFactorPass"\s*:\s*true/.test(text) && /hedgeCycleProfitFactorNet"\s*:\s*null/.test(text)) return "legacy_profit_factor_claim";
  if (/phase2[0-9].*profit factor/i.test(text) || /PF denominator missing/i.test(text)) return "corrected_accounting_required";
  return null;
}

export function markAccountingAffectedArtifactsStale(input: {
  workspaceRoot?: string;
  replacementArtifact?: string;
} = {}): AccountingStaleArtifactReport {
  const workspaceRoot = input.workspaceRoot ?? "k线数据分析";
  const replacementArtifact = input.replacementArtifact ?? "k线数据分析/dossiers/phase30a_corrected_accounting_dossier.md";
  const files = [
    ...walk(join(workspaceRoot, "indexes")),
    ...walk(join(workspaceRoot, "dossiers")),
    ...walk(join(workspaceRoot, "dual_account_replays_v4_3")),
    ...walk(join(workspaceRoot, "expanded_paper_replay_phase27"))
  ];
  const artifacts: AccountingStaleArtifact[] = [];
  for (const artifactPath of [...new Set(files)].sort()) {
    if (
      artifactPath.includes("phase30a_corrected_accounting_dossier")
      || artifactPath.includes("corrected_hedge_cycle_metrics")
      || artifactPath.includes("corrected_dual_account_robustness")
      || artifactPath.includes("corrected_dual_account_promotion")
      || artifactPath.includes("profit_factor_integrity_audit")
      || artifactPath.includes("hedge_cycle_accounting_integrity_audit")
      || artifactPath.includes("accounting_affected_stale_artifacts")
    ) {
      continue;
    }
    const text = readFileSync(artifactPath, "utf8");
    const staleReason = classify(text);
    if (!staleReason) continue;
    artifacts.push({
      artifactPath,
      sha256: computeArtifactHash(text),
      staleReason,
      replacementArtifact,
      status: staleReason === "legacy_profit_factor_claim" ? "superseded" : "diagnostic_only"
    });
  }
  return {
    generatedAt: new Date().toISOString(),
    artifactCount: files.length,
    staleCount: artifacts.length,
    artifacts,
    verdict: artifacts.length > 0 ? "warning" : "pass",
    noLiveExecution: true
  };
}

export function writeAccountingStaleArtifactReport(report: AccountingStaleArtifactReport, outputPath = "k线数据分析/indexes/accounting_affected_stale_artifacts.json"): AccountingStaleArtifactReport {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
