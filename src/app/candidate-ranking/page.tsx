import { DataTable } from "../../components/tables/DataTable.tsx";
import { listCandidateRankings } from "../../lib/candidateRankingStore.ts";
import { createStrategyCandidate, rankStrategyCandidates, summarizeCandidateRanking } from "../../lib/strategyCandidateRanking.ts";

export default function CandidateRankingPage() {
  const candidates = rankStrategyCandidates([
    createStrategyCandidate({
      candidateId: "candidate_waiting_multi_dataset",
      strategyFamily: "trend_momentum",
      entryRuleId: "entry_trend_momentum_v1",
      exitRuleIds: ["exit_fixed_stop_1pct_v1", "exit_time_12_6_v1"],
      stoplossConfig: { fixedStopLossPct: 0.012 },
      takeprofitConfig: { takeProfitPct: 0.02 },
      trailingConfig: { trailingStartPct: 0.012 },
      timeStopConfig: { maxHoldBars: 12 },
      sizingRuleId: "regime_risk_adjusted",
      costScenario: "rebate_60pct_stress_checked",
      datasets: ["synthetic_placeholder"],
      scoreInputs: { netAfterCost: 20, maxDrawdown: 0.12, stabilityScore: 55, crossRegimeScore: 50, multiTimeframeScore: 30, executionFragilityScore: 35, rebateDependencyScore: 0.25, failureCount: 1, riskBudgetBreaches: 0 }
    })
  ]);
  const summary = summarizeCandidateRanking(candidates);
  const artifacts = listCandidateRankings();
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Strategy Candidate Ranking</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge warn">{summary.total} candidates</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Candidate", "Family", "Score", "Verdict", "Downgrades"]}
          rows={candidates.map((candidate) => [candidate.candidateId, candidate.strategyFamily, candidate.scoreComponents.totalScore, candidate.verdict, candidate.downgradeReasons.join(",") || "none"])}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Ranking Artifacts", "Latest Verdict", "Boundary"]} rows={[[artifacts.length, artifacts.at(-1)?.verdict ?? "waiting_for_user_real_data", "ranking is not advice"]]} />
      </section>
    </>
  );
}
