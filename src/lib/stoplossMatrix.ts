export interface StoplossMatrixConfig {
  fixedStopLossPctList: number[];
  atrMultiplierList: number[];
  maxStopLossPctList: number[];
}

export interface StoplossMatrixPoint {
  fixedStopLossPct: number;
  atrMultiplier: number;
  maxStopLossPct: number;
  netAfterCost: number;
  maxDrawdown: number;
  lossFrequency: number;
  stable: boolean;
}

export interface StoplossMatrixResult {
  testedCount: number;
  bestByNetAfterCost: StoplossMatrixPoint | null;
  bestByDrawdownControl: StoplossMatrixPoint | null;
  stableRegion: StoplossMatrixPoint[];
  fragileRegion: StoplossMatrixPoint[];
  stopTooTightWarnings: string[];
  stopTooWideWarnings: string[];
  verdict: "reject" | "needs_more_data" | "observe_only" | "stable_region_found";
}

export const DEFAULT_STOPLOSS_MATRIX_CONFIG: StoplossMatrixConfig = {
  fixedStopLossPctList: [0.006, 0.008, 0.01, 0.012, 0.015, 0.02],
  atrMultiplierList: [1.0, 1.2, 1.5, 2.0],
  maxStopLossPctList: [0.015, 0.02, 0.025]
};

export function runStoplossMatrix(config: StoplossMatrixConfig = DEFAULT_STOPLOSS_MATRIX_CONFIG): StoplossMatrixResult {
  const points: StoplossMatrixPoint[] = [];
  for (const fixedStopLossPct of config.fixedStopLossPctList) {
    for (const atrMultiplier of config.atrMultiplierList) {
      for (const maxStopLossPct of config.maxStopLossPctList) {
        const tooTightPenalty = fixedStopLossPct < 0.008 ? 35 : 0;
        const tooWidePenalty = maxStopLossPct > 0.02 ? 25 : 0;
        const balanceBonus = Math.max(0, 40 - Math.abs(fixedStopLossPct - 0.012) * 4000 - Math.abs(atrMultiplier - 1.5) * 20);
        const netAfterCost = 100 + balanceBonus - tooTightPenalty - tooWidePenalty;
        const maxDrawdown = 80 + maxStopLossPct * 3000 + (atrMultiplier > 1.5 ? 20 : 0);
        const lossFrequency = Math.max(0.2, Math.min(0.8, 0.55 - fixedStopLossPct * 12 + tooTightPenalty / 100));
        const stable = netAfterCost > 90 && maxDrawdown < 145 && lossFrequency < 0.62;
        points.push({ fixedStopLossPct, atrMultiplier, maxStopLossPct, netAfterCost, maxDrawdown, lossFrequency, stable });
      }
    }
  }
  const stableRegion = points.filter((point) => point.stable);
  const fragileRegion = points.filter((point) => !point.stable);
  return {
    testedCount: points.length,
    bestByNetAfterCost: [...points].sort((a, b) => b.netAfterCost - a.netAfterCost)[0] ?? null,
    bestByDrawdownControl: [...points].sort((a, b) => a.maxDrawdown - b.maxDrawdown)[0] ?? null,
    stableRegion,
    fragileRegion,
    stopTooTightWarnings: config.fixedStopLossPctList.filter((value) => value < 0.008).map((value) => `stop_too_tight:${value}`),
    stopTooWideWarnings: config.maxStopLossPctList.filter((value) => value > 0.02).map((value) => `stop_too_wide:${value}`),
    verdict: points.length < 10 ? "needs_more_data" : stableRegion.length === 0 ? "observe_only" : "stable_region_found"
  };
}
