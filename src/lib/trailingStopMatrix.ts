export interface TrailingStopMatrixConfig {
  trailingStartPctList: number[];
  trailingCallbackPctList: number[];
}

export interface TrailingStopMatrixPoint {
  trailingStartPct: number;
  trailingCallbackPct: number;
  lockProfitScore: number;
  trendCaptureScore: number;
  stable: boolean;
}

export interface TrailingStopMatrixResult {
  testedCount: number;
  bestByLockProfit: TrailingStopMatrixPoint | null;
  bestByTrendCapture: TrailingStopMatrixPoint | null;
  prematureExitWarnings: string[];
  givebackWarnings: string[];
  stableRegion: TrailingStopMatrixPoint[];
  verdict: "needs_more_data" | "observe_only" | "stable_region_found";
}

export const DEFAULT_TRAILING_STOP_MATRIX_CONFIG: TrailingStopMatrixConfig = {
  trailingStartPctList: [0.008, 0.012, 0.015, 0.02],
  trailingCallbackPctList: [0.003, 0.005, 0.008, 0.01]
};

export function runTrailingStopMatrix(config: TrailingStopMatrixConfig = DEFAULT_TRAILING_STOP_MATRIX_CONFIG): TrailingStopMatrixResult {
  const points: TrailingStopMatrixPoint[] = [];
  for (const trailingStartPct of config.trailingStartPctList) {
    for (const trailingCallbackPct of config.trailingCallbackPctList) {
      const prematurePenalty = trailingCallbackPct < 0.005 ? 22 : 0;
      const givebackPenalty = trailingCallbackPct > 0.008 ? 18 : 0;
      const lockProfitScore = Math.max(0, 100 - trailingCallbackPct * 5000 - prematurePenalty);
      const trendCaptureScore = Math.max(0, 100 - Math.abs(trailingStartPct - 0.015) * 3000 - givebackPenalty);
      const stable = lockProfitScore >= 55 && trendCaptureScore >= 60;
      points.push({ trailingStartPct, trailingCallbackPct, lockProfitScore, trendCaptureScore, stable });
    }
  }
  return {
    testedCount: points.length,
    bestByLockProfit: [...points].sort((a, b) => b.lockProfitScore - a.lockProfitScore)[0] ?? null,
    bestByTrendCapture: [...points].sort((a, b) => b.trendCaptureScore - a.trendCaptureScore)[0] ?? null,
    prematureExitWarnings: config.trailingCallbackPctList.filter((value) => value < 0.005).map((value) => `premature_exit_risk:${value}`),
    givebackWarnings: config.trailingCallbackPctList.filter((value) => value > 0.008).map((value) => `giveback_risk:${value}`),
    stableRegion: points.filter((point) => point.stable),
    verdict: points.length < 8 ? "needs_more_data" : points.some((point) => point.stable) ? "stable_region_found" : "observe_only"
  };
}
