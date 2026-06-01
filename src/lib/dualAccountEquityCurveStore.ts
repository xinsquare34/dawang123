import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { computeArtifactHash } from "./artifactStore.ts";

export interface DualAccountEquityCurveArtifact {
  replayId: string;
  datasetVersionId: string;
  accountAEquityPath: string;
  accountBEquityPath: string;
  combinedEquityPath: string;
  sha256: string;
  startEquity: number;
  endEquity: number;
  combinedMaxDrawdown: number;
  verdict: "pass" | "warning";
}

function drawdown(curve: number[]): number {
  let peak = curve[0] ?? 0;
  let max = 0;
  for (const value of curve) {
    peak = Math.max(peak, value);
    max = Math.max(max, peak - value);
  }
  return max;
}

export function saveDualAccountEquityCurves(input: { replayId: string; datasetVersionId: string; accountA: number[]; accountB: number[]; combined: number[]; root?: string }): DualAccountEquityCurveArtifact {
  const root = input.root ?? "k线数据分析/dual_account_replays/equity_curves";
  const accountAEquityPath = join(root, `${input.replayId}_account_a.json`);
  const accountBEquityPath = join(root, `${input.replayId}_account_b.json`);
  const combinedEquityPath = join(root, `${input.replayId}_combined.json`);
  mkdirSync(dirname(accountAEquityPath), { recursive: true });
  writeFileSync(accountAEquityPath, `${JSON.stringify(input.accountA)}\n`);
  writeFileSync(accountBEquityPath, `${JSON.stringify(input.accountB)}\n`);
  writeFileSync(combinedEquityPath, `${JSON.stringify(input.combined)}\n`);
  const sha256 = computeArtifactHash(`${readFileSync(accountAEquityPath)}${readFileSync(accountBEquityPath)}${readFileSync(combinedEquityPath)}`);
  return { replayId: input.replayId, datasetVersionId: input.datasetVersionId, accountAEquityPath, accountBEquityPath, combinedEquityPath, sha256, startEquity: input.combined[0] ?? 0, endEquity: input.combined.at(-1) ?? 0, combinedMaxDrawdown: drawdown(input.combined), verdict: input.combined.length > 1 ? "pass" : "warning" };
}

export function verifyDualAccountEquityCurveHash(artifact: DualAccountEquityCurveArtifact): boolean {
  return [artifact.accountAEquityPath, artifact.accountBEquityPath, artifact.combinedEquityPath].every((path) => existsSync(path))
    && computeArtifactHash(`${readFileSync(artifact.accountAEquityPath)}${readFileSync(artifact.accountBEquityPath)}${readFileSync(artifact.combinedEquityPath)}`) === artifact.sha256;
}
