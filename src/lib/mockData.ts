import { runBacktest } from "./backtest.ts";
import { validateOHLCVData } from "./dataQuality.ts";
import { calculateLiveReadinessScore } from "./liveReadiness.ts";
import { runParameterScan } from "./parameterScan.ts";
import { runPermutationTest } from "./permutation.ts";
import type { OHLCVBar } from "./types.ts";

export function generateMockOHLCV(count = 260, symbol = "MOCK-USDT", timeframe = "5m"): OHLCVBar[] {
  const start = Date.UTC(2026, 0, 1, 0, 0, 0);
  const bars: OHLCVBar[] = [];
  let close = 100;
  for (let index = 0; index < count; index += 1) {
    const regimeWave = Math.sin(index / 16) * 0.006;
    const microWave = Math.sin(index / 5) * 0.003;
    const trend = index < count * 0.35 ? 0.0012 : index < count * 0.65 ? -0.0004 : 0.0007;
    const shock = index === 118 ? -0.035 : index === 122 ? 0.025 : 0;
    const nextClose = Math.max(1, close * (1 + trend + regimeWave + microWave + shock));
    const open = close;
    const high = Math.max(open, nextClose) * (1 + 0.002 + Math.abs(Math.sin(index)) * 0.002);
    const low = Math.min(open, nextClose) * (1 - 0.002 - Math.abs(Math.cos(index)) * 0.002);
    const volumeBase = 5000 + Math.sin(index / 9) * 900;
    const volume = Math.max(100, volumeBase + (Math.abs(shock) > 0 ? 12000 : 0) + (index % 37 === 0 ? 2500 : 0));
    close = nextClose;
    bars.push({
      timestamp: start + index * 5 * 60 * 1000,
      open,
      high,
      low,
      close: nextClose,
      volume,
      symbol,
      timeframe,
      quoteVolume: volume * nextClose,
      trades: Math.round(volume / 12),
      takerBuyVolume: volume * (0.45 + Math.sin(index / 7) * 0.08),
      takerSellVolume: volume * (0.45 - Math.sin(index / 7) * 0.08),
      spreadPct: 0.00028 + Math.abs(Math.sin(index / 13)) * 0.00012,
      orderBookImbalance: Math.sin(index / 10) * 0.3,
      cancellationRate: Math.abs(Math.sin(index / 31)) * 0.1
    });
  }
  return bars;
}

export const mockBars = generateMockOHLCV();
export const mockDataQuality = validateOHLCVData(mockBars);
export const mockBacktestReport = runBacktest(mockBars, { strategyId: "trend_momentum", dataSource: "mock" });
export const mockHedgeReport = runBacktest(mockBars, { strategyId: "hedge_vol_capture", riskPerTradePct: 0.08, dataSource: "mock" });
export const mockScanResult = runParameterScan({ bars: mockBars, strategyId: "trend_momentum", limit: 18 });
export const mockPermutationResult = runPermutationTest({
  returns: mockBacktestReport.tradeJournal.map((trade) => trade.netPnLAfterAllCosts),
  iterations: 500,
  actualMetric: mockBacktestReport.profitFactor,
  seed: 7
});
export const mockLiveReadiness = calculateLiveReadinessScore({
  dataQuality: mockDataQuality,
  backtest: mockBacktestReport,
  outOfSampleScore: 0.52,
  permutation: mockPermutationResult,
  paperReplayStability: 0.5,
  humanReviewComplete: false
});
