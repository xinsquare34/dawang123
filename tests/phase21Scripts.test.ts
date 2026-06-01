import test from "node:test";
import assert from "node:assert/strict";
import { parseArgs as parsePlanArgs } from "../scripts/generate-phase21-download-plan.mjs";
import { parseArgs as parseReplayArgs } from "../scripts/run-phase21-expanded-paper-replay.mjs";
import { parseArgs as parseReauditArgs } from "../scripts/run-phase21-expanded-reaudit.mjs";

test("phase21 plan parser defaults months", () => {
  assert.ok(parsePlanArgs([]).months.includes("2026-03"));
});

test("phase21 plan parser accepts month list", () => {
  assert.deepEqual(parsePlanArgs(["--months", "2026-01,2026-02"]).months, ["2026-01", "2026-02"]);
});

test("phase21 replay parser defaults input dir", () => {
  assert.equal(parseReplayArgs([]).inputDir, "k线数据分析/normalized/user_offline/");
});

test("phase21 replay parser accepts input dir", () => {
  assert.equal(parseReplayArgs(["--input-dir", "x"]).inputDir, "x");
});

test("phase21 replay parser accepts out dir", () => {
  assert.equal(parseReplayArgs(["--out", "y"]).outDir, "y");
});

test("phase21 replay parser accepts max datasets", () => {
  assert.equal(parseReplayArgs(["--max-datasets", "2"]).maxDatasets, 2);
});

test("phase21 reaudit parser defaults root", () => {
  assert.equal(parseReauditArgs([]).root, "k线数据分析/dual_account_replays_phase21");
});

test("phase21 reaudit parser accepts root", () => {
  assert.equal(parseReauditArgs(["--root", "z"]).root, "z");
});

test("phase21 parsers ignore unknown args", () => {
  assert.equal(parseReplayArgs(["--unknown", "x"]).maxDatasets, 4);
});

test("phase21 script defaults avoid live words", () => {
  assert.equal(/createOrder|placeOrder|submitOrder/.test(JSON.stringify(parseReplayArgs([]))), false);
});

