import { DataTable } from "../../components/tables/DataTable.tsx";
import { loadDatasetBars } from "../../lib/datasetRegistry.ts";
import { createExperiment } from "../../lib/experimentRegistry.ts";
import { rerunExperimentById, type ExperimentRunConfig } from "../../lib/reproducibleRunner.ts";

export default function RunsPage() {
  const registryPath = "/private/tmp/hermes_ui_runs_experiments.json";
  const experiment = createExperiment({
    researcher: "codex",
    strategyName: "trend_momentum",
    strategyVersion: "research-v1",
    datasetIds: ["trend_up_5m"],
    timeframes: ["5m"],
    parameterSet: { adx: 20 },
    testedParameterCount: 1,
    randomSeed: 42,
    validationMethod: "local_replay",
    walkForwardConfig: {},
    permutationConfig: {},
    costModelConfig: {},
    notes: ["ui sample"],
    registryPath
  });
  const config: ExperimentRunConfig = {
    experimentId: experiment.experimentId,
    strategyVersionId: "trend_momentum@research-v1",
    datasetIds: ["trend_up_5m"],
    parameterSet: { adx: 20 },
    randomSeed: 42,
    costScenario: "normal_exchange_cost",
    validationConfig: {},
    permutationConfig: {},
    walkForwardConfig: {},
    promotionGateConfig: {}
  };
  const run = rerunExperimentById({ experimentId: experiment.experimentId, config, datasets: { trend_up_5m: loadDatasetBars("trend_up_5m") }, registryPath });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Experiment Runs</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge good">{run.status}</span>
      </div>
      <section className="card">
        <DataTable headers={["Run", "Config Hash", "Result Hash", "Reproducibility", "Linked Artifacts", "Summary"]} rows={[[run.runId, run.configHash.slice(0, 16), run.resultHash.slice(0, 16), run.status, run.reportArtifactId ?? "pending", run.summary]]} />
      </section>
    </>
  );
}
