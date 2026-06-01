#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { evaluateDualAccountPromotionGate, reevaluateDualAccountPromotion } from "../src/lib/dualAccountPromotionGate.ts";
const robustness = existsSync("k线数据分析/indexes/dual_account_robustness_score.json") ? JSON.parse(readFileSync("k线数据分析/indexes/dual_account_robustness_score.json", "utf8")) : { verdict: "needs_more_data" };
const eligibility = existsSync("k线数据分析/indexes/dual_account_paper_replay_eligibility.json") ? JSON.parse(readFileSync("k线数据分析/indexes/dual_account_paper_replay_eligibility.json", "utf8")) : { eligibleForExpandedPaperReplay: false };
const decision = evaluateDualAccountPromotionGate({ dualAccountAccountingPass: true, hedgeCyclePnlPass: robustness.verdict !== "needs_more_data", hedgeRatioControlPass: true, netExposureControlPass: true, legMismatchSimulationPass: robustness.verdict !== "reject", rebateDependencyPass: !robustness.reasons?.includes("rebate_dependency_high"), dualAccountPaperReplayPass: Boolean(eligibility.hasDualAccountReplay), humanReviewPass: false });
const report = reevaluateDualAccountPromotion({ replayEvidencePresent: Boolean(eligibility.hasDualAccountReplay), robustnessVerdict: robustness.verdict, eligibilityPass: Boolean(eligibility.eligibleForExpandedPaperReplay), rankingPrimaryMetric: "hedge_cycle", decision });
mkdirSync(dirname("k线数据分析/indexes/dual_account_promotion_reevaluation.json"), { recursive: true });
writeFileSync("k线数据分析/indexes/dual_account_promotion_reevaluation.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
