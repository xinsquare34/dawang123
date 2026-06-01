import { DataTable } from "../../components/tables/DataTable.tsx";
import { dryRunBatchRealDatasetTrials } from "../../lib/batchRealDatasetTrial.ts";

export default function BatchTrialsPage() {
  const dryRun = dryRunBatchRealDatasetTrials({
    inputDir: "data/user_offline",
    outputDir: "data/research/real_offline_trials",
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum_v1",
    parameterSet: { adx: 20, volumeRatio: 1.2 },
    costScenario: "normal_exchange_cost",
    dryRun: true
  });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Batch Real Offline Trials</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">dry-run preview</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Batch", "Datasets", "Executed", "Skipped", "Failed", "Status"]}
          rows={[[dryRun.batchId, dryRun.datasetCount, dryRun.executedCount, dryRun.skippedCount, dryRun.failedCount, dryRun.auditStatus]]}
        />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable headers={["Skipped Reason"]} rows={(dryRun.skippedReasons.length === 0 ? ["no_ready_dataset_yet"] : dryRun.skippedReasons).map((reason) => [reason])} />
      </section>
    </>
  );
}
