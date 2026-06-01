export interface StrategyPortfolio {
  portfolioId: string;
  name: string;
  strategyVersions: string[];
  weights: Record<string, number>;
  createdAt: string;
  notes: string[];
}

export interface StrategyPortfolioReport {
  portfolioId: string;
  strategyCount: number;
  correlationMatrix: number[][];
  contributionByStrategy: Record<string, number>;
  drawdownContribution: Record<string, number>;
  simultaneousLossEvents: number;
  diversificationScore: number;
  concentrationRisk: "low" | "medium" | "high";
  verdict: "pass" | "warning" | "reject";
}

export function createStrategyPortfolio(input: { portfolioId?: string; name: string; strategyVersions: string[]; weights?: Record<string, number>; notes?: string[] }): StrategyPortfolio {
  const equalWeight = input.strategyVersions.length === 0 ? 0 : 1 / input.strategyVersions.length;
  const weights = input.weights ?? Object.fromEntries(input.strategyVersions.map((version) => [version, equalWeight]));
  return { portfolioId: input.portfolioId ?? `portfolio_${Date.now()}`, name: input.name, strategyVersions: input.strategyVersions, weights, createdAt: new Date().toISOString(), notes: input.notes ?? [] };
}

function correlation(left: number[], right: number[]): number {
  const length = Math.min(left.length, right.length);
  if (length === 0) return 0;
  const a = left.slice(0, length);
  const b = right.slice(0, length);
  const avgA = a.reduce((sum, value) => sum + value, 0) / length;
  const avgB = b.reduce((sum, value) => sum + value, 0) / length;
  const numerator = a.reduce((sum, value, index) => sum + (value - avgA) * (b[index]! - avgB), 0);
  const denomA = Math.sqrt(a.reduce((sum, value) => sum + (value - avgA) ** 2, 0));
  const denomB = Math.sqrt(b.reduce((sum, value) => sum + (value - avgB) ** 2, 0));
  return denomA === 0 || denomB === 0 ? 0 : numerator / (denomA * denomB);
}

export function computeStrategyCorrelationMatrix(pnlByStrategy: Record<string, number[]>): number[][] {
  const keys = Object.keys(pnlByStrategy);
  return keys.map((left) => keys.map((right) => left === right ? 1 : correlation(pnlByStrategy[left] ?? [], pnlByStrategy[right] ?? [])));
}

export function computePnLContribution(portfolio: StrategyPortfolio, pnlByStrategy: Record<string, number[]>): Record<string, number> {
  return Object.fromEntries(portfolio.strategyVersions.map((version) => {
    const total = (pnlByStrategy[version] ?? []).reduce((sum, value) => sum + value, 0);
    return [version, total * (portfolio.weights[version] ?? 0)];
  }));
}

export function detectSimultaneousLossEvents(pnlByStrategy: Record<string, number[]>): number {
  const arrays = Object.values(pnlByStrategy);
  const length = Math.min(...arrays.map((array) => array.length));
  let count = 0;
  for (let index = 0; index < length; index += 1) {
    if (arrays.length > 1 && arrays.every((array) => (array[index] ?? 0) < 0)) count += 1;
  }
  return count;
}

export function computeDiversificationScore(correlationMatrix: number[][]): number {
  const offDiagonal: number[] = [];
  for (let row = 0; row < correlationMatrix.length; row += 1) {
    for (let col = 0; col < correlationMatrix[row]!.length; col += 1) if (row !== col) offDiagonal.push(Math.abs(correlationMatrix[row]![col]!));
  }
  const avgCorr = offDiagonal.length === 0 ? 1 : offDiagonal.reduce((sum, value) => sum + value, 0) / offDiagonal.length;
  return Math.round(Math.max(0, (1 - avgCorr) * 100));
}

export function generatePortfolioReport(portfolio: StrategyPortfolio, pnlByStrategy: Record<string, number[]>): StrategyPortfolioReport {
  const correlationMatrix = computeStrategyCorrelationMatrix(pnlByStrategy);
  const contributionByStrategy = computePnLContribution(portfolio, pnlByStrategy);
  const drawdownContribution = Object.fromEntries(portfolio.strategyVersions.map((version) => [version, Math.min(...(pnlByStrategy[version] ?? [0]))]));
  const simultaneousLossEvents = detectSimultaneousLossEvents(pnlByStrategy);
  const diversificationScore = computeDiversificationScore(correlationMatrix);
  const maxWeight = Math.max(0, ...Object.values(portfolio.weights));
  const concentrationRisk = maxWeight > 0.6 ? "high" : maxWeight > 0.4 ? "medium" : "low";
  const verdict = concentrationRisk === "high" || simultaneousLossEvents > 5 ? "warning" : diversificationScore < 25 ? "warning" : "pass";
  return { portfolioId: portfolio.portfolioId, strategyCount: portfolio.strategyVersions.length, correlationMatrix, contributionByStrategy, drawdownContribution, simultaneousLossEvents, diversificationScore, concentrationRisk, verdict };
}
