import { buildUserOfflineDataCatalog, type UserOfflineDatasetCatalog } from "./userOfflineDataCatalog.ts";

export interface RealDataGateStatus {
  candidateCount: number;
  readyForTrialCount: number;
  limitedTrialCount: number;
  blockedCount: number;
  hasAtLeastOneRealDataset: boolean;
  hasAtLeastThreeSymbols: boolean;
  hasAtLeastTwoTimeframes: boolean;
  readySymbols: string[];
  readyTimeframes: string[];
  verdict: "waiting_for_user_data" | "single_dataset_ready" | "multi_dataset_ready" | "insufficient_coverage" | "blocked";
  warnings: string[];
}

export function evaluateRealDataGate(catalog: UserOfflineDatasetCatalog): RealDataGateStatus {
  const ready = catalog.datasets.filter((dataset) => dataset.readyForTrial && dataset.sourceType === "user_offline");
  const readySymbols = [...new Set(ready.map((dataset) => dataset.symbol))];
  const readyTimeframes = [...new Set(ready.map((dataset) => dataset.timeframe))];
  const hasAtLeastThreeSymbols = readySymbols.length >= 3;
  const hasAtLeastTwoTimeframes = readyTimeframes.length >= 2;
  const verdict =
    catalog.candidateCount === 0 ? "waiting_for_user_data"
      : ready.length === 0 && catalog.blockedCount > 0 ? "blocked"
        : ready.length === 0 ? "waiting_for_user_data"
          : ready.length === 1 ? "single_dataset_ready"
            : hasAtLeastThreeSymbols && hasAtLeastTwoTimeframes ? "multi_dataset_ready"
              : "insufficient_coverage";
  return {
    candidateCount: catalog.candidateCount,
    readyForTrialCount: ready.length,
    limitedTrialCount: catalog.limitedTrialCount,
    blockedCount: catalog.blockedCount,
    hasAtLeastOneRealDataset: ready.length > 0,
    hasAtLeastThreeSymbols,
    hasAtLeastTwoTimeframes,
    readySymbols,
    readyTimeframes,
    verdict,
    warnings: [
      ...(ready.length === 0 ? ["no_real_offline_ready_dataset"] : []),
      ...(!hasAtLeastThreeSymbols && ready.length > 1 ? ["symbol_coverage_insufficient"] : []),
      ...(!hasAtLeastTwoTimeframes && ready.length > 1 ? ["timeframe_coverage_insufficient"] : [])
    ]
  };
}

export function evaluateRealDataGateFromDirectory(directory = "data/user_offline"): RealDataGateStatus {
  return evaluateRealDataGate(buildUserOfflineDataCatalog(directory));
}
