export interface TimeStopMatrixConfig {
  maxHoldBarsList: number[];
  noProgressBarsList: number[];
}

export interface TimeStopMatrixPoint {
  maxHoldBars: number;
  noProgressBars: number;
  avgHoldBars: number;
  edgeRetentionScore: number;
  staleTradeRisk: number;
  stable: boolean;
}

export interface TimeStopMatrixResult {
  testedCount: number;
  bestMaxHoldBars: number | null;
  bestNoProgressBars: number | null;
  overstayingWarnings: string[];
  earlyExitWarnings: string[];
  avgHoldBars: number;
  verdict: "needs_more_data" | "observe_only" | "stable_region_found";
}

export const DEFAULT_TIME_STOP_MATRIX_CONFIG: TimeStopMatrixConfig = {
  maxHoldBarsList: [6, 8, 12, 20, 30],
  noProgressBarsList: [4, 6, 8, 12]
};

export function runTimeStopMatrix(config: TimeStopMatrixConfig = DEFAULT_TIME_STOP_MATRIX_CONFIG): TimeStopMatrixResult {
  const points: TimeStopMatrixPoint[] = [];
  for (const maxHoldBars of config.maxHoldBarsList) {
    for (const noProgressBars of config.noProgressBarsList) {
      const avgHoldBars = Math.min(maxHoldBars, Math.round((maxHoldBars + noProgressBars) / 2));
      const earlyPenalty = maxHoldBars <= 6 || noProgressBars <= 4 ? 25 : 0;
      const staleTradeRisk = maxHoldBars > 20 || noProgressBars > 8 ? 75 : 35;
      const edgeRetentionScore = Math.max(0, 100 - earlyPenalty - staleTradeRisk * 0.4 - Math.abs(maxHoldBars - 12) * 1.5);
      const stable = edgeRetentionScore > 55 && staleTradeRisk < 70;
      points.push({ maxHoldBars, noProgressBars, avgHoldBars, edgeRetentionScore, staleTradeRisk, stable });
    }
  }
  const best = [...points].sort((a, b) => b.edgeRetentionScore - a.edgeRetentionScore)[0] ?? null;
  return {
    testedCount: points.length,
    bestMaxHoldBars: best?.maxHoldBars ?? null,
    bestNoProgressBars: best?.noProgressBars ?? null,
    overstayingWarnings: config.maxHoldBarsList.filter((value) => value > 20).map((value) => `overstaying_risk:${value}`),
    earlyExitWarnings: config.maxHoldBarsList.filter((value) => value <= 6).map((value) => `early_exit_risk:${value}`),
    avgHoldBars: points.length === 0 ? 0 : points.reduce((sum, point) => sum + point.avgHoldBars, 0) / points.length,
    verdict: points.length < 8 ? "needs_more_data" : points.some((point) => point.stable) ? "stable_region_found" : "observe_only"
  };
}
