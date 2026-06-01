import { DataTable } from "../../components/tables/DataTable.tsx";
import { auditCrossDatasetStability } from "../../lib/crossDatasetStability.ts";
import { auditCrossRegimePerformance } from "../../lib/crossRegimeAudit.ts";
import { auditMultiTimeframeConsistency } from "../../lib/multiTimeframeConsistency.ts";
import { createPortfolioOfflineDossier } from "../../lib/portfolioOfflineDossier.ts";
import { calculateStrategyRobustnessScore } from "../../lib/strategyRobustnessScore.ts";
import { validateSafetyBoundary } from "../../lib/safety.ts";

export default function PortfolioDossierPage() {
  const safety = validateSafetyBoundary();
  const crossDataset = auditCrossDatasetStability({ strategyName: "Trend Momentum", strategyVersionId: "trend_momentum_v1", performances: [] });
  const crossRegime = auditCrossRegimePerformance({ strategyName: "Trend Momentum", performances: [] });
  const multiTimeframe = auditMultiTimeframeConsistency({ strategyName: "Trend Momentum", symbol: "pending", results: [] });
  const robustness = calculateStrategyRobustnessScore({
    realOfflineDatasetCount: 0,
    syntheticOnly: false,
    crossDataset,
    crossRegime,
    multiTimeframe,
    reproducible: false,
    safety
  });
  const dossier = createPortfolioOfflineDossier({
    strategyName: "Trend Momentum",
    strategyVersionId: "trend_momentum_v1",
    datasetCount: 0,
    symbols: [],
    timeframes: [],
    crossDatasetStability: crossDataset,
    crossRegimePerformance: crossRegime,
    multiTimeframeConsistency: multiTimeframe,
    portfolioRiskSummary: "waiting for user offline batch trials",
    tcaSummary: "waiting for user offline batch trials",
    rebateDependencySummary: "waiting for user offline batch trials",
    promotionSummary: "no promotion without user offline evidence",
    robustnessScore: robustness,
    safetyStatus: safety
  });
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Portfolio Offline Dossier</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className="badge bad">{dossier.finalInstitutionalVerdict}</span>
      </div>
      <section className="card">
        <DataTable
          headers={["Field", "Value", "Notes"]}
          rows={[
            ["datasetCount", dossier.datasetCount, "real offline datasets required"],
            ["robustnessScore", dossier.robustnessScore.totalScore, dossier.robustnessScore.verdict],
            ["crossDataset", dossier.crossDatasetStability.verdict, dossier.crossDatasetStability.reasons.join(",") || "none"],
            ["requiredNextActions", dossier.requiredNextActions.join(","), "offline research only"]
          ]}
        />
      </section>
    </>
  );
}
