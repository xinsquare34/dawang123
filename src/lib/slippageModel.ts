import type { OHLCVBar } from "./types.ts";

export interface SlippageInput {
  notional: number;
  bar: OHLCVBar;
  baseSlippagePct: number;
}

export interface SlippageEstimate {
  estimatedSlippagePct: number;
  estimatedSlippageCost: number;
  liquidityRisk: "low" | "medium" | "high";
}

export function estimateSlippage(input: SlippageInput): SlippageEstimate {
  if (input.notional < 0) throw new Error("notional must be non-negative");
  const spreadPct = input.bar.spreadPct ?? (input.bar.spread ? input.bar.spread / input.bar.close : 0.0004);
  const quoteVolume = input.bar.quoteVolume ?? input.bar.close * input.bar.volume;
  const participation = quoteVolume > 0 ? input.notional / quoteVolume : 1;
  const depthPenalty = input.bar.depthChange !== undefined && input.bar.depthChange < 0 ? Math.abs(input.bar.depthChange) * 0.001 : 0;
  const cancellationPenalty = (input.bar.cancellationRate ?? 0) * 0.001;
  const estimatedSlippagePct = Math.max(0, input.baseSlippagePct + spreadPct / 2 + participation * 0.01 + depthPenalty + cancellationPenalty);
  const liquidityRisk = estimatedSlippagePct > 0.0015 ? "high" : estimatedSlippagePct > 0.0008 ? "medium" : "low";

  return {
    estimatedSlippagePct: Math.round(estimatedSlippagePct * 1e8) / 1e8,
    estimatedSlippageCost: Math.round(input.notional * estimatedSlippagePct * 1e8) / 1e8,
    liquidityRisk
  };
}
