import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getKlineWorkspacePaths } from "./klineWorkspace.ts";
import type { KlineWorkspaceDatasetCatalog } from "./klineWorkspaceDatasetCatalog.ts";

export interface CoverageCell {
  symbol: string;
  timeframe: string;
  month: string;
  exists: boolean;
  rowCount: number;
  qualityScore: number;
  readyForStrategyLab: boolean;
}

export interface KlineCoverageMatrix {
  symbols: string[];
  timeframes: string[];
  months: string[];
  coverageCells: CoverageCell[];
  missingCells: CoverageCell[];
  sufficientCoverage: boolean;
  warnings: string[];
}

export function buildKlineCoverageMatrix(input: {
  catalog: KlineWorkspaceDatasetCatalog;
  symbols?: string[];
  timeframes?: string[];
  months?: string[];
}): KlineCoverageMatrix {
  const symbols = input.symbols ?? Object.keys(input.catalog.bySymbol).sort();
  const timeframes = input.timeframes ?? Object.keys(input.catalog.byTimeframe).sort();
  const months = input.months ?? Object.keys(input.catalog.byMonthCoverage).sort();
  const coverageCells: CoverageCell[] = [];
  for (const symbol of symbols) {
    for (const timeframe of timeframes) {
      for (const month of months) {
        const dataset = input.catalog.datasets.find((item) => item.symbol === symbol && item.timeframe === timeframe && item.monthCoverage.includes(month));
        coverageCells.push({
          symbol,
          timeframe,
          month,
          exists: Boolean(dataset),
          rowCount: dataset?.rowCount ?? 0,
          qualityScore: dataset?.qualityScore ?? 0,
          readyForStrategyLab: Boolean(dataset?.readyForStrategyLab)
        });
      }
    }
  }
  const missingCells = coverageCells.filter((cell) => !cell.exists);
  const requiredSymbols = symbols.filter((symbol) => symbol === "BTCUSDT" || symbol === "ETHUSDT");
  const requiredTimeframes = timeframes.filter((timeframe) => timeframe === "5m" || timeframe === "15m");
  const requiredMonths = months.filter((month) => month === "2026-03" || month === "2026-04");
  const sufficientCoverage = requiredSymbols.length > 0 && requiredTimeframes.length > 0 && requiredMonths.length > 0
    && requiredSymbols.every((symbol) => requiredTimeframes.every((timeframe) => requiredMonths.every((month) => coverageCells.some((cell) => cell.symbol === symbol && cell.timeframe === timeframe && cell.month === month && cell.readyForStrategyLab))));
  return {
    symbols,
    timeframes,
    months,
    coverageCells,
    missingCells,
    sufficientCoverage,
    warnings: [
      ...(missingCells.length > 0 ? [`missing_cells:${missingCells.length}`] : []),
      ...(sufficientCoverage ? [] : ["batch_1_2_coverage_incomplete"])
    ]
  };
}

export function saveKlineCoverageMatrix(matrix: KlineCoverageMatrix, projectRoot = "."): string {
  const path = join(getKlineWorkspacePaths(projectRoot).indexesDir, "kline_coverage_matrix.json");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(matrix, null, 2)}\n`);
  return path;
}
