import type { HedgeCycle } from "./hedgeCycle.ts";

export interface HedgeExposureRiskReport {
  longNotional: number;
  shortNotional: number;
  grossExposure: number;
  netExposure: number;
  netExposurePct: number;
  hedgeRatio: number;
  hedgeRatioDeviation: number;
  exposureVerdict: "balanced" | "warning" | "blocked" | "invalid";
  reasons: string[];
}

export function evaluateHedgeExposure(input: { longNotional: number; shortNotional: number; oneLegMissing?: boolean }): HedgeExposureRiskReport {
  const grossExposure = input.longNotional + input.shortNotional;
  const netExposure = input.longNotional - input.shortNotional;
  const netExposurePct = grossExposure === 0 ? 0 : Math.abs(netExposure) / grossExposure;
  const hedgeRatio = input.longNotional === 0 ? 0 : input.shortNotional / input.longNotional;
  const hedgeRatioDeviation = Math.abs(1 - hedgeRatio);
  const reasons = [
    ...(input.oneLegMissing ? ["one_leg_missing"] : []),
    ...(grossExposure <= 0 ? ["zero_gross_exposure"] : []),
    ...(hedgeRatio < 0.6 || hedgeRatio > 1.5 ? ["hedge_ratio_blocked"] : []),
    ...(netExposurePct > 0.35 ? ["net_exposure_blocked"] : []),
    ...(netExposurePct > 0.2 && netExposurePct <= 0.35 ? ["net_exposure_warning"] : []),
    ...((hedgeRatio < 0.8 || hedgeRatio > 1.2) && hedgeRatio >= 0.6 && hedgeRatio <= 1.5 ? ["hedge_ratio_warning"] : [])
  ];
  const exposureVerdict: HedgeExposureRiskReport["exposureVerdict"] =
    grossExposure <= 0 ? "invalid"
      : input.oneLegMissing || reasons.some((reason) => reason.endsWith("_blocked")) ? "blocked"
        : reasons.some((reason) => reason.endsWith("_warning")) ? "warning"
          : "balanced";
  return { longNotional: input.longNotional, shortNotional: input.shortNotional, grossExposure, netExposure, netExposurePct, hedgeRatio, hedgeRatioDeviation, exposureVerdict, reasons };
}

export function evaluateHedgeCycleExposure(cycle: HedgeCycle): HedgeExposureRiskReport {
  return evaluateHedgeExposure({
    longNotional: cycle.longLeg?.notional ?? 0,
    shortNotional: cycle.shortLeg?.notional ?? 0,
    oneLegMissing: !cycle.longLeg || !cycle.shortLeg
  });
}
