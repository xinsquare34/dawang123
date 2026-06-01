#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { buildDualAccountReplayIndex } from "../src/lib/dualAccountReplayIndex.ts";
import { calculateDualAccountRobustness, writeDualAccountRobustnessScore } from "../src/lib/dualAccountRobustnessScore.ts";

const stability = JSON.parse(readFileSync("k线数据分析/indexes/repaired_hedge_cycle_stability_audit.json", "utf8"));
const regime = JSON.parse(readFileSync("k线数据分析/indexes/repaired_hedge_cycle_regime_audit.json", "utf8"));
const timeframe = JSON.parse(readFileSync("k线数据分析/indexes/repaired_hedge_cycle_timeframe_consistency.json", "utf8"));
const replayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays_repaired");
const score = writeDualAccountRobustnessScore(
  calculateDualAccountRobustness({ stability, regime, timeframe, hasDualReplay: replayIndex.replayCount > 0 }),
  "k线数据分析/indexes/repaired_dual_account_robustness_score.json"
);
console.log(JSON.stringify(score, null, 2));
