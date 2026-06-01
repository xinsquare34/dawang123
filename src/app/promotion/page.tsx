import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { mockBacktestReport, mockDataQuality, mockLiveReadiness } from "../../lib/mockData.ts";
import { evaluatePortfolioRisk } from "../../lib/portfolioRisk.ts";
import { evaluatePromotionGate } from "../../lib/promotionGate.ts";
import { computeStrategyLogicHash, computeParameterSchemaHash } from "../../lib/strategyVersionRegistry.ts";
import { generateTCAReport } from "../../lib/tca.ts";

export default function PromotionPage() {
  const strategyVersion = {
    strategyId: "trend_momentum",
    strategyName: "Trend Momentum",
    version: "research-v1",
    createdAt: new Date(0).toISOString(),
    logicHash: computeStrategyLogicHash("trend momentum v1"),
    parameterSchemaHash: computeParameterSchemaHash({ adx: "number" }),
    description: "research-only trend continuation strategy",
    allowedRegimes: ["trend_up", "trend_down"],
    blockedRegimes: ["panic", "low_liquidity"],
    riskRules: ["no real execution", "rebate dependency reject"],
    changeLog: ["initial research version"],
    status: "research" as const
  };
  const experiment = {
    experimentId: "exp_ui_mock",
    createdAt: new Date(0).toISOString(),
    researcher: "codex" as const,
    strategyName: "Trend Momentum",
    strategyVersion: "research-v1",
    datasetIds: ["synthetic"],
    timeframes: ["5m"],
    parameterSetHash: "mock",
    parameterSetSummary: "{}",
    testedParameterCount: 1,
    randomSeed: 42,
    validationMethod: "local",
    walkForwardConfig: {},
    permutationConfig: {},
    costModelConfig: {},
    resultSummary: "ui mock",
    verdict: "warning" as const,
    artifactPaths: [],
    notes: []
  };
  const result = evaluatePromotionGate({
    dataQuality: mockDataQuality,
    strategyVersion,
    experiment,
    backtest: mockBacktestReport,
    walkForwardVerdict: "reject",
    tca: generateTCAReport({ report: mockBacktestReport }),
    portfolioRisk: evaluatePortfolioRisk({ report: mockBacktestReport }),
    liveReadiness: mockLiveReadiness,
    safety: mockBacktestReport.safety,
    syntheticOnly: true
  });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Promotion Gate</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge warn">{result.level}</span>
      </div>
      <div className="grid cols-3">
        <MetricCard label="Promotion Level" value={result.level} />
        <MetricCard label="Live Allowed" value={String(result.liveAllowed)} />
        <MetricCard label="Reason Count" value={result.reasons.length} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Reason / Action", "Value"]}
          rows={[...result.reasons.map((reason) => ["reason", reason]), ...result.nextRequiredActions.map((action) => ["next", action])]}
        />
      </section>
    </>
  );
}
