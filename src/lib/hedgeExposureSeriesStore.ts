import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface HedgeExposureSeriesArtifact {
  replayId: string;
  datasetVersionId: string;
  hedgeRatioSeriesPath: string;
  netExposureSeriesPath: string;
  grossExposureSeriesPath: string;
  hedgeRatioBreachCount: number;
  netExposureBreachCount: number;
  maxNetExposurePct: number;
  verdict: "pass" | "warning" | "blocked";
}

export function saveHedgeExposureSeries(input: { replayId: string; datasetVersionId: string; hedgeRatio: number[]; netExposure: number[]; grossExposure: number[]; root?: string }): HedgeExposureSeriesArtifact {
  const root = input.root ?? "k线数据分析/dual_account_replays/exposure_series";
  const hedgeRatioSeriesPath = join(root, `${input.replayId}_hedge_ratio.json`);
  const netExposureSeriesPath = join(root, `${input.replayId}_net_exposure.json`);
  const grossExposureSeriesPath = join(root, `${input.replayId}_gross_exposure.json`);
  mkdirSync(dirname(hedgeRatioSeriesPath), { recursive: true });
  writeFileSync(hedgeRatioSeriesPath, `${JSON.stringify(input.hedgeRatio)}\n`);
  writeFileSync(netExposureSeriesPath, `${JSON.stringify(input.netExposure)}\n`);
  writeFileSync(grossExposureSeriesPath, `${JSON.stringify(input.grossExposure)}\n`);
  const netExposurePct = input.netExposure.map((value, index) => Math.abs(value) / Math.max(1, input.grossExposure[index] ?? 0));
  const hedgeRatioBreachCount = input.hedgeRatio.filter((ratio) => ratio < 0.8 || ratio > 1.2).length;
  const netExposureBreachCount = netExposurePct.filter((value) => value > 0.2).length;
  const maxNetExposurePct = Math.max(0, ...netExposurePct);
  return {
    replayId: input.replayId,
    datasetVersionId: input.datasetVersionId,
    hedgeRatioSeriesPath,
    netExposureSeriesPath,
    grossExposureSeriesPath,
    hedgeRatioBreachCount,
    netExposureBreachCount,
    maxNetExposurePct,
    verdict: maxNetExposurePct > 0.35 ? "blocked" : hedgeRatioBreachCount > 0 || netExposureBreachCount > 0 ? "warning" : "pass"
  };
}

export function loadHedgeExposureSeries(path: string): number[] {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as number[] : [];
}
