export interface BacktestPaperMetrics {
  winRate: number;
  expectancy: number;
  maxDrawdown: number;
  slippage: number;
  tradeCount: number;
  avgHoldBars: number;
}

export interface BacktestPaperComparison {
  strategyName: string;
  strategyVersionId: string;
  backtestMetrics: BacktestPaperMetrics;
  paperMetrics: BacktestPaperMetrics;
  deviation: {
    winRateDeviation: number;
    expectancyDeviation: number;
    drawdownDeviation: number;
    slippageDeviation: number;
    tradeCountDeviation: number;
    avgHoldTimeDeviation: number;
  };
  explanationCandidates: string[];
  verdict: "aligned" | "mild_deviation" | "severe_deviation" | "insufficient_paper_data";
}

export function classifyDeviation(comparison: BacktestPaperComparison): BacktestPaperComparison["verdict"] {
  if (comparison.paperMetrics.tradeCount < 30) return "insufficient_paper_data";
  const severe = Math.abs(comparison.deviation.expectancyDeviation) > Math.abs(comparison.backtestMetrics.expectancy) * 0.5 || comparison.deviation.slippageDeviation > comparison.backtestMetrics.slippage * 1.5;
  if (severe) return "severe_deviation";
  const mild = Math.abs(comparison.deviation.winRateDeviation) > 0.08 || comparison.deviation.drawdownDeviation > 0.08;
  return mild ? "mild_deviation" : "aligned";
}

export function suggestInvestigationFocus(comparison: BacktestPaperComparison): string[] {
  const suggestions: string[] = [];
  if (comparison.paperMetrics.tradeCount < 30) suggestions.push("collect_more_paper_samples");
  if (comparison.deviation.slippageDeviation > comparison.backtestMetrics.slippage * 1.5) suggestions.push("execution_model_needs_revision");
  if (comparison.deviation.winRateDeviation < -0.1) suggestions.push("strategy_decay_or_overfit");
  if (comparison.deviation.drawdownDeviation > 0.1) suggestions.push("risk_model_underestimated_drawdown");
  return suggestions.length > 0 ? suggestions : ["continue_paper_monitoring"];
}

export function compareBacktestAndPaper(input: {
  strategyName: string;
  strategyVersionId: string;
  backtestMetrics: BacktestPaperMetrics;
  paperMetrics: BacktestPaperMetrics;
}): BacktestPaperComparison {
  const comparison: BacktestPaperComparison = {
    strategyName: input.strategyName,
    strategyVersionId: input.strategyVersionId,
    backtestMetrics: input.backtestMetrics,
    paperMetrics: input.paperMetrics,
    deviation: {
      winRateDeviation: input.paperMetrics.winRate - input.backtestMetrics.winRate,
      expectancyDeviation: input.paperMetrics.expectancy - input.backtestMetrics.expectancy,
      drawdownDeviation: input.paperMetrics.maxDrawdown - input.backtestMetrics.maxDrawdown,
      slippageDeviation: input.paperMetrics.slippage - input.backtestMetrics.slippage,
      tradeCountDeviation: input.paperMetrics.tradeCount - input.backtestMetrics.tradeCount,
      avgHoldTimeDeviation: input.paperMetrics.avgHoldBars - input.backtestMetrics.avgHoldBars
    },
    explanationCandidates: [],
    verdict: "aligned"
  };
  const verdict = classifyDeviation(comparison);
  return { ...comparison, verdict, explanationCandidates: suggestInvestigationFocus({ ...comparison, verdict }) };
}
