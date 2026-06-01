import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { evaluateHedgeExposure } from "../../lib/hedgeExposureRisk.ts";
import { createAccountedHedgeCycle } from "../../lib/dualAccountPnlAccounting.ts";
import { runDualLegExecutionSimulations, summarizeDualLegExecutionSimulations } from "../../lib/dualLegExecutionSimulator.ts";
import { existsSync, readFileSync } from "node:fs";

export default function HedgeRiskPage() {
  const exposure = evaluateHedgeExposure({ longNotional: 10000, shortNotional: 9600 });
  const cycle = createAccountedHedgeCycle({
    symbol: "BTCUSDT",
    timeframe: "5m",
    strategyVersionId: "trend_momentum_v1",
    hedgeIntentId: "risk_demo",
    long: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 101, quantity: 100, feePaid: 10, rebateReceived: 6, slippageCost: 3, fundingCost: 0 },
    short: { entryTime: 1, exitTime: 2, entryPrice: 100, exitPrice: 99.5, quantity: 96, feePaid: 10, rebateReceived: 6, slippageCost: 3, fundingCost: 0 }
  });
  const simulations = runDualLegExecutionSimulations(cycle);
  const summary = summarizeDualLegExecutionSimulations(simulations);
  const eligibility = existsSync("k线数据分析/indexes/dual_account_paper_replay_eligibility.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/dual_account_paper_replay_eligibility.json", "utf8")) as { eligibleForExpandedPaperReplay?: boolean; blockingReasons?: string[] }
    : null;
  const repairedEligibility = existsSync("k线数据分析/indexes/repaired_dual_account_paper_replay_eligibility.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/repaired_dual_account_paper_replay_eligibility.json", "utf8")) as { eligibleForExpandedPaperReplay?: boolean; blockingReasons?: string[] }
    : null;
  const v3Eligibility = existsSync("k线数据分析/indexes/v3_dual_account_paper_replay_eligibility.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/v3_dual_account_paper_replay_eligibility.json", "utf8")) as { eligibleForExpandedPaperReplay?: boolean; blockingReasons?: string[] }
    : null;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Hedge Risk</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${exposure.exposureVerdict === "balanced" ? "good" : "warn"}`}>{exposure.exposureVerdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Hedge Ratio" value={exposure.hedgeRatio.toFixed(3)} sub="0.8-1.2 balanced" />
        <MetricCard label="Net Exposure" value={`${(exposure.netExposurePct * 100).toFixed(2)}%`} sub="portfolio risk" />
        <MetricCard label="Mismatch Blocked" value={summary.blocked} sub="simulated scenarios" />
        <MetricCard label="Max Mismatch Cost" value={summary.maxMismatchCost.toFixed(2)} sub="deducted from cycle net" />
        <MetricCard label="Replay Eligibility" value={eligibility?.eligibleForExpandedPaperReplay ? "eligible" : "not_eligible"} sub={eligibility?.blockingReasons?.[0] ?? "awaiting audit"} />
        <MetricCard label="Repaired Eligibility" value={repairedEligibility?.eligibleForExpandedPaperReplay ? "eligible" : "not_eligible"} sub={repairedEligibility?.blockingReasons?.[0] ?? "awaiting repair audit"} />
        <MetricCard label="V3 Eligibility" value={v3Eligibility?.eligibleForExpandedPaperReplay ? "eligible" : "not_eligible"} sub={v3Eligibility?.blockingReasons?.[0] ?? "low-frequency gate"} />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Scenario", "Entry Sync", "Exit Sync", "Risk", "Verdict"]}
          rows={simulations.map((result) => [result.scenarioId, result.entrySyncScore, result.exitSyncScore, result.legMismatchRisk, result.verdict])}
        />
      </section>
    </>
  );
}
