import { readFileSync } from "node:fs";
import { writeCorrectedAccountingDossier } from "../src/lib/correctedAccountingDossier.ts";

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

const dossier = writeCorrectedAccountingDossier({
  generatedAt: new Date().toISOString(),
  title: "Phase 30-A Corrected Accounting Dossier",
  profitFactorIntegrity: readJson("k线数据分析/indexes/profit_factor_integrity_audit.json"),
  hedgeCycleAccounting: readJson("k线数据分析/indexes/hedge_cycle_accounting_integrity_audit.json"),
  staleArtifacts: readJson("k线数据分析/indexes/accounting_affected_stale_artifacts.json"),
  correctedMetrics: readJson("k线数据分析/indexes/corrected_hedge_cycle_metrics.json"),
  correctedRobustness: readJson("k线数据分析/indexes/corrected_dual_account_robustness.json"),
  correctedPromotion: readJson("k线数据分析/indexes/corrected_dual_account_promotion.json"),
  localEngineeringClosure: readJson("k线数据分析/indexes/local_engineering_closure.json"),
  noLiveExecution: true
});
console.log(JSON.stringify(dossier, null, 2));
