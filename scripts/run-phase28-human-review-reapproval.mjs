#!/usr/bin/env node
import { writePhase28HumanReviewArtifacts } from "../src/lib/phase28HumanReviewReApproval.ts";

const report = writePhase28HumanReviewArtifacts();

console.log(JSON.stringify({
  phase: report.phase,
  decision: report.decision,
  allowPhase29And30: report.allowPhase29And30,
  approvedForTestnet: report.promotionReviewLock.approvedForTestnet,
  approvedForLive: report.promotionReviewLock.approvedForLive,
  itemsPath: "k线数据分析/indexes/human_review_items.json",
  lockPath: "k线数据分析/indexes/promotion_review_lock.json",
  dossierPath: "k线数据分析/dossiers/human_review_dossier.md",
  noLiveExecution: report.noLiveExecution
}, null, 2));
