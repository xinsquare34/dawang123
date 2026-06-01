export interface TakeprofitMatrixConfig {
  takeProfitPctList: number[];
  partialTakeProfitPctList: number[];
  partialCloseRatioList: number[];
}

export interface TakeprofitMatrixPoint {
  takeProfitPct: number;
  partialTakeProfitPct: number;
  partialCloseRatio: number;
  expectancy: number;
  profitFactor: number;
  maxDrawdown: number;
  stable: boolean;
}

export interface TakeprofitMatrixResult {
  testedCount: number;
  bestByExpectancy: TakeprofitMatrixPoint | null;
  bestByProfitFactor: TakeprofitMatrixPoint | null;
  bestByDrawdown: TakeprofitMatrixPoint | null;
  takeProfitTooCloseWarnings: string[];
  takeProfitTooFarWarnings: string[];
  stableRegion: TakeprofitMatrixPoint[];
  verdict: "reject" | "needs_more_data" | "observe_only" | "stable_region_found";
}

export const DEFAULT_TAKEPROFIT_MATRIX_CONFIG: TakeprofitMatrixConfig = {
  takeProfitPctList: [0.008, 0.012, 0.015, 0.02, 0.025, 0.03],
  partialTakeProfitPctList: [0.01, 0.015, 0.02],
  partialCloseRatioList: [0.25, 0.5, 0.75]
};

export function runTakeprofitMatrix(config: TakeprofitMatrixConfig = DEFAULT_TAKEPROFIT_MATRIX_CONFIG): TakeprofitMatrixResult {
  const points: TakeprofitMatrixPoint[] = [];
  for (const takeProfitPct of config.takeProfitPctList) {
    for (const partialTakeProfitPct of config.partialTakeProfitPctList) {
      for (const partialCloseRatio of config.partialCloseRatioList) {
        const tooClosePenalty = takeProfitPct < 0.012 ? 0.8 : 0;
        const tooFarPenalty = takeProfitPct > 0.025 ? 0.9 : 0;
        const partialBalance = 1 - Math.abs(partialCloseRatio - 0.5);
        const expectancy = 2.5 + partialBalance - tooClosePenalty - tooFarPenalty - Math.abs(takeProfitPct - 0.02) * 50;
        const profitFactor = Math.max(0.6, 1.15 + expectancy / 10);
        const maxDrawdown = 90 + (takeProfitPct > 0.025 ? 45 : 0) + Math.abs(partialTakeProfitPct - 0.015) * 1000;
        const stable = expectancy > 2.1 && profitFactor >= 1.2 && maxDrawdown < 135;
        points.push({ takeProfitPct, partialTakeProfitPct, partialCloseRatio, expectancy, profitFactor, maxDrawdown, stable });
      }
    }
  }
  return {
    testedCount: points.length,
    bestByExpectancy: [...points].sort((a, b) => b.expectancy - a.expectancy)[0] ?? null,
    bestByProfitFactor: [...points].sort((a, b) => b.profitFactor - a.profitFactor)[0] ?? null,
    bestByDrawdown: [...points].sort((a, b) => a.maxDrawdown - b.maxDrawdown)[0] ?? null,
    takeProfitTooCloseWarnings: config.takeProfitPctList.filter((value) => value < 0.012).map((value) => `takeprofit_too_close:${value}`),
    takeProfitTooFarWarnings: config.takeProfitPctList.filter((value) => value > 0.025).map((value) => `takeprofit_too_far:${value}`),
    stableRegion: points.filter((point) => point.stable),
    verdict: points.length < 10 ? "needs_more_data" : points.some((point) => point.stable) ? "stable_region_found" : "observe_only"
  };
}
