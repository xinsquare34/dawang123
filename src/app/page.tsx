import { MetricCard } from "../components/cards/MetricCard.tsx";
import { MiniLineChart } from "../components/charts/MiniLineChart.tsx";
import { SafetyBoundaryPanel } from "../components/safety/SafetyBoundaryPanel.tsx";
import { DataTable } from "../components/tables/DataTable.tsx";
import { mockBacktestReport, mockDataQuality, mockLiveReadiness, mockScanResult } from "../lib/mockData.ts";
import { listLocalBuildVerificationRecords } from "../lib/localBuildVerification.ts";
import { buildUserOfflineIntakeReport } from "../lib/userOfflineDataIntake.ts";
import { createFeatureStore } from "../lib/featureStore.ts";
import { summarizeSignalOutcomes } from "../lib/signalRegistry.ts";
import { buildFailureMemoryReport } from "../lib/failureMemoryBank.ts";
import { summarizeReviewQueue } from "../lib/humanReviewWorkbench.ts";
import { listMatrixResults } from "../lib/matrixResultStore.ts";
import { listCandidateRankings } from "../lib/candidateRankingStore.ts";
import { buildStrategyLabResultIndex } from "../lib/strategyLabResultIndex.ts";
import { buildUserCommandSummary } from "../lib/userCommandSummary.ts";
import { buildLocalBuildClosureChecklist } from "../lib/localBuildClosureChecklist.ts";
import { evaluateRealDataGateFromDirectory } from "../lib/realDataGate.ts";
import { validateKlineWorkspace } from "../lib/klineWorkspace.ts";
import { buildKlineIsolationReport } from "../lib/klineDataIsolationPolicy.ts";
import { createDefaultDualAccountConfig, validateDualAccountConfig } from "../lib/dualAccountModel.ts";
import { buildDualAccountReplayIndex } from "../lib/dualAccountReplayIndex.ts";
import { existsSync, readFileSync } from "node:fs";
import Link from "next/link";

function pct(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

export default function DashboardPage() {
  const rejected = mockScanResult.ledger.rejectedCount;
  const passed = mockScanResult.ledger.passedCount;
  const userOfflineCandidates = buildUserOfflineIntakeReport();
  const localBuild = listLocalBuildVerificationRecords().at(-1);
  const featureStore = createFeatureStore();
  const signalSummary = summarizeSignalOutcomes([]);
  const failureSummary = buildFailureMemoryReport([]);
  const reviewQueue = summarizeReviewQueue();
  const matrixArtifacts = listMatrixResults();
  const candidateRankingArtifacts = listCandidateRankings();
  const strategyLabIndex = buildStrategyLabResultIndex();
  const commandSummary = buildUserCommandSummary({
    npmAvailable: false,
    localBuild: buildLocalBuildClosureChecklist({ record: localBuild ?? null }),
    realDataGate: evaluateRealDataGateFromDirectory(),
    resultIndex: strategyLabIndex
  });
  const klineWorkspace = validateKlineWorkspace();
  const klineIsolation = buildKlineIsolationReport();
  const dualAccount = validateDualAccountConfig(createDefaultDualAccountConfig());
  const dualReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays");
  const repairedDualReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_repaired");
  const v3DualReplayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_v3");
  const v3Robustness = existsSync("k线数据分析/indexes/v3_dual_account_robustness_score.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/v3_dual_account_robustness_score.json", "utf8")) as { verdict?: string; totalScore?: number }
    : null;
  const readyForTrialCount = userOfflineCandidates.filter((candidate) => candidate.readyForTrial).length;
  const onboardingState = readyForTrialCount > 0 ? "ready_for_trial" : "waiting_for_real_data";
  const navCards = [
    ["/data", "Data Import", "CSV quality audit"],
    ["/strategy", "Strategy Lab", "simulation configuration"],
    ["/strategy-lab", "Entry Lab", "signal-only entry research"],
    ["/exit-lab", "Exit Lab", "exit and matrix research"],
    ["/sizing-lab", "Sizing Lab", "virtual risk sizing rules"],
    ["/rebate-matrix", "Rebate Matrix", "0-80% cost scenarios"],
    ["/fake-breakout", "Fake Breakout", "filter research"],
    ["/candidate-ranking", "Candidate Ranking", "no advice ranking"],
    ["/paper-replay", "Paper Replay Clock", "bar-by-bar simulation"],
    ["/backtest", "Backtest Report", "cost-adjusted report"],
    ["/hedge", "Hedge Book", "virtual A/B exposure"],
    ["/scan", "Parameter Scan", "multiple testing ledger"],
    ["/permutation", "Permutation Test", "statistical significance"],
    ["/replay", "Paper Replay", "simulated trade journal"],
    ["/risk", "Risk Panel", "risk gate overview"],
    ["/regime", "Regime Labels", "dataset regime coverage"],
    ["/research", "Research Registry", "experiments and artifacts"],
    ["/datasets", "Dataset Manifests", "lineage and provenance"],
    ["/artifacts", "Artifacts", "hash and integrity index"],
    ["/runs", "Runs", "reproducibility status"],
    ["/exports", "Exports", "batch report summaries"],
    ["/local-validation", "Local Validation", "npm build checklist"],
    ["/strategy-lab-runbook", "Strategy Lab Runbook", "activation commands"],
    ["/data-prep", "Data Prep", "CSV normalizer and meta template"],
    ["/kline-analysis", "K线数据分析", "isolated public kline workspace"],
    ["/dual-account", "Dual Account Hedge", "A/B virtual account model"],
    ["/hedge-cycles", "Hedge Cycles", "combined cycle accounting"],
    ["/dual-account-replay", "Dual Replay", "A/B paper replay foundation"],
    ["/hedge-risk", "Hedge Risk", "ratio and mismatch simulation"],
    ["/public-data", "Public Data", "public download commands"],
    ["/user-offline", "User Offline Data", "CSV and metadata intake"],
    ["/user-offline-catalog", "Offline Catalog", "multi-dataset readiness"],
    ["/batch-trials", "Batch Trials", "multi-dataset trial preview"],
    ["/stability", "Stability Audits", "cross dataset and regime checks"],
    ["/portfolio-dossier", "Portfolio Dossier", "portfolio-level offline report"],
    ["/features", "Feature Store", "feature lineage and leakage risk"],
    ["/signals", "Signal Registry", "signal outcomes and rejects"],
    ["/execution-sim", "Execution Sim", "fill quality and fragility"],
    ["/decay", "Decay Monitor", "recent vs reference drift"],
    ["/failure-memory", "Failure Memory", "known failure patterns"],
    ["/research-notes", "Research Notes", "agent notebook and contradictions"],
    ["/human-review", "Human Review", "manual review workbench"],
    ["/portfolio-lab", "Portfolio Lab", "strategy correlation and contribution"],
    ["/risk-budget", "Risk Budget", "virtual risk budgets"],
    ["/real-trials", "Real Offline Trials", "dossier and promotion status"],
    ["/tca", "TCA", "transaction cost analysis"],
    ["/promotion", "Promotion Gate", "institutional review level"],
    ["/safety", "Safety Boundary", "default-deny flags"],
    ["/live-plan", "Manual Live Test Plan", "plan-only review"]
  ] as const;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Dashboard</h2>
          <p>Mode: Research / Backtest / Paper / Dry-run / Testnet-ready</p>
        </div>
        <span className="badge good">noExchangeCalls</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Data Quality" value={mockDataQuality.dataCompletenessScore} sub={mockDataQuality.verdict} />
        <MetricCard label="Backtests" value={mockScanResult.ledger.testedParameterSets} sub="audited parameter sets" />
        <MetricCard label="Passed / Rejected" value={`${passed} / ${rejected}`} sub="candidate filter output" />
        <MetricCard label="Live Readiness" value={mockLiveReadiness.score} sub={mockLiveReadiness.grade} />
        <MetricCard label="Frontend Build Verified" value="false" sub="user local npm required" />
        <MetricCard label="Build Verification" value={localBuild?.finalVerdict ?? "unverified"} sub={localBuild?.devServerUrl || "record local result"} />
        <MetricCard label="User Offline Candidates" value={userOfflineCandidates.length} sub={`${readyForTrialCount} ready for trial`} />
        <MetricCard label="Real Data Status" value={onboardingState} sub="synthetic is not real offline data" />
        <MetricCard label="Batch Trial Count" value={0} sub="no user offline batch yet" />
        <MetricCard label="Portfolio Robustness" value="needs_more_data" sub="awaiting multi-dataset evidence" />
        <MetricCard label="Real Offline Trials" value={0} sub="awaiting user CSV dossier" />
        <MetricCard label="Latest Promotion" value="none" sub="no real offline trial yet" />
        <MetricCard label="Features" value={featureStore.features.length} sub="active research definitions" />
        <MetricCard label="Signals" value={signalSummary.count} sub="signals are not orders" />
        <MetricCard label="Failure Memory" value={failureSummary.total} sub={`${failureSummary.openCount} open`} />
        <MetricCard label="Human Reviews" value={reviewQueue.pendingCount} sub="pending manual reviews" />
        <MetricCard label="Decay Warnings" value={0} sub="paper comparator pending" />
        <MetricCard label="Execution Fragility" value="not_run" sub="awaiting dataset evidence" />
        <MetricCard label="Concentration Risk" value="not_run" sub="portfolio lab pending" />
        <MetricCard label="Risk Budget Breaches" value={0} sub="virtual budgets only" />
        <MetricCard label="Strategy Lab Runs" value={candidateRankingArtifacts.length} sub="bridge artifacts" />
        <MetricCard label="Matrix Artifacts" value={matrixArtifacts.length} sub="Phase 12 persistence" />
        <MetricCard label="Candidate Rankings" value={candidateRankingArtifacts.length} sub="not advice" />
        <MetricCard label="Paper Replays" value={0} sub="waiting for user data" />
        <MetricCard label="Signal Bridge" value="pass" sub="coverage checked in pipeline" />
        <MetricCard label="Failure Bridge" value="pass" sub="memory coverage checked" />
        <MetricCard label="Activation Commands" value={commandSummary.status} sub={commandSummary.warnings.join(",") || "ready"} />
        <MetricCard label="Latest Lab Run" value={strategyLabIndex.latestRun?.runId ?? "none"} sub={strategyLabIndex.warnings.at(0) ?? "no run index warnings"} />
        <MetricCard label="Kline Workspace" value={klineWorkspace.verdict} sub="k线数据分析" />
        <MetricCard label="Kline Isolation" value={klineIsolation.verdict} sub={klineIsolation.warnings.at(0) ?? "large data isolated"} />
        <MetricCard label="Dual Account Model" value={dualAccount.verdict} sub="HedgeCycle is primary" />
        <MetricCard label="Dual Replay Count" value={dualReplayIndex.replayCount} sub={dualReplayIndex.verdict} />
        <MetricCard label="Repaired Replay Count" value={repairedDualReplayIndex.replayCount} sub={repairedDualReplayIndex.verdict} />
        <MetricCard label="V3 Replay Count" value={v3DualReplayIndex.replayCount} sub={v3DualReplayIndex.verdict} />
        <MetricCard label="V3 Robustness" value={v3Robustness?.verdict ?? "not_run"} sub={v3Robustness?.totalScore ?? "low-frequency selector"} />
      </div>
      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <section className="card">
          <div className="page-title" style={{ marginBottom: 8 }}>
            <div>
              <h2>Equity Curve</h2>
              <p>net return after fees, rebate, slippage, and funding</p>
            </div>
            <span className={`badge ${mockBacktestReport.netReturnAfterFunding > 0 ? "good" : "bad"}`}>{pct(mockBacktestReport.netReturnAfterFunding)}</span>
          </div>
          <MiniLineChart values={mockBacktestReport.equityCurve} />
        </section>
        <SafetyBoundaryPanel />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Audit Item", "Value", "Verdict"]}
          rows={[
            ["tradeCount", mockBacktestReport.tradeCount, mockBacktestReport.tradeCount < 50 ? "sample_too_small" : "continue_validation"],
            ["feePnLShare", pct(mockBacktestReport.feePnLShare), mockBacktestReport.feePnLShare > 0.5 ? "reject" : "observe"],
            ["rebateDependencyScore", pct(mockBacktestReport.rebateDependencyScore), mockBacktestReport.rebateDependencyScore > 0.5 ? "reject_for_live" : "continue_validation"],
            ["safety", mockBacktestReport.safety.status, mockBacktestReport.safety.message]
          ]}
        />
      </section>
      <section className="grid cols-3" style={{ marginTop: 16 }}>
        {navCards.map(([href, title, sub]) => (
          <Link className="card" key={href} href={href}>
            <div className="metric-label">{title}</div>
            <div className="metric-sub">{sub}</div>
          </Link>
        ))}
      </section>
    </>
  );
}
