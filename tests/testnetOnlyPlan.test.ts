import test from "node:test";
import assert from "node:assert/strict";
import { buildTestnetOnlyPlan, generateTestnetReadinessMarkdown, validateTestnetOnlyPlan, writeTestnetOnlyPlanArtifacts } from "../src/lib/testnetOnlyPlan.ts";

test("testnet plan is design only", () => {
  assert.equal(buildTestnetOnlyPlan().architecture.mode, "design_only");
});

test("testnet plan has no api connection", () => {
  assert.equal(buildTestnetOnlyPlan().architecture.noApiConnection, true);
});

test("testnet plan forbids credential storage", () => {
  assert.equal(buildTestnetOnlyPlan().credentialIsolation.storageAllowed, false);
});

test("testnet plan forbids env credential reads in current phase", () => {
  assert.equal(buildTestnetOnlyPlan().credentialIsolation.readFromEnvAllowed, false);
});

test("testnet plan forbids order submission", () => {
  assert.equal(buildTestnetOnlyPlan().architecture.noOrderSubmission, true);
});

test("testnet permission policy requires read only first", () => {
  assert.equal(buildTestnetOnlyPlan().permissionPolicy.readOnlyPermissionRequiredFirst, true);
});

test("testnet permission policy disables trading by default", () => {
  assert.equal(buildTestnetOnlyPlan().permissionPolicy.tradingPermissionDisabledByDefault, true);
});

test("testnet plan requires kill switch", () => {
  assert.equal(buildTestnetOnlyPlan().riskControls.killSwitch.required, true);
});

test("testnet kill switch defaults engaged", () => {
  assert.equal(buildTestnetOnlyPlan().riskControls.killSwitch.defaultState, "engaged");
});

test("testnet plan defines virtual loss cap", () => {
  assert.ok(buildTestnetOnlyPlan().riskControls.virtualLossCap.maxDailyVirtualLossPct > 0);
});

test("testnet plan defines order count cap", () => {
  assert.ok(buildTestnetOnlyPlan().riskControls.orderCountCap.maxOrdersPerDay > 0);
});

test("testnet plan defines symbol whitelist", () => {
  assert.deepEqual(buildTestnetOnlyPlan().riskControls.symbolWhitelist.symbols, ["BTCUSDT", "ETHUSDT"]);
});

test("testnet plan defines notional cap", () => {
  assert.ok(buildTestnetOnlyPlan().riskControls.notionalCap.maxVirtualNotionalUsd > 0);
});

test("testnet plan defines turnover cap", () => {
  assert.ok(buildTestnetOnlyPlan().riskControls.dailyTurnoverCap.maxVirtualTurnoverUsd > 0);
});

test("testnet plan requires emergency stop", () => {
  assert.equal(buildTestnetOnlyPlan().riskControls.emergencyStop.required, true);
});

test("testnet audit log is append only", () => {
  assert.equal(buildTestnetOnlyPlan().auditLogSchema.appendOnly, true);
});

test("testnet manual review gate is required", () => {
  assert.equal(buildTestnetOnlyPlan().manualReviewGate.required, true);
});

test("paper to testnet gate is not ready", () => {
  assert.equal(buildTestnetOnlyPlan().paperToTestnetPromotionGate.currentVerdict, "not_ready");
});

test("testnet plan enforces no mainnet", () => {
  assert.equal(buildTestnetOnlyPlan().noMainnetEnforcement.mainnetAllowed, false);
});

test("testnet plan validates safe design", () => {
  assert.equal(validateTestnetOnlyPlan(buildTestnetOnlyPlan()).verdict, "pass");
});

test("testnet validation blocks unsafe api connection", () => {
  const plan = buildTestnetOnlyPlan();
  plan.architecture.noApiConnection = false;
  assert.equal(validateTestnetOnlyPlan(plan).verdict, "blocked");
});

test("testnet validation blocks key storage", () => {
  const plan = buildTestnetOnlyPlan();
  plan.credentialIsolation.storageAllowed = true;
  assert.equal(validateTestnetOnlyPlan(plan).verdict, "blocked");
});

test("testnet validation blocks mainnet", () => {
  const plan = buildTestnetOnlyPlan();
  plan.noMainnetEnforcement.mainnetAllowed = true;
  assert.equal(validateTestnetOnlyPlan(plan).verdict, "blocked");
});

test("testnet dossier markdown includes kill switch", () => {
  const plan = buildTestnetOnlyPlan();
  assert.ok(generateTestnetReadinessMarkdown({ dossierId: "x", generatedAt: "now", plan, forbiddenExecutionFound: false }).includes("Kill Switch"));
});

test("testnet dossier markdown includes no mainnet", () => {
  const plan = buildTestnetOnlyPlan();
  assert.ok(generateTestnetReadinessMarkdown({ dossierId: "x", generatedAt: "now", plan, forbiddenExecutionFound: false }).includes("No Mainnet"));
});

test("testnet writer saves plan and dossier", () => {
  const result = writeTestnetOnlyPlanArtifacts();
  assert.equal(result.validation.verdict, "pass");
});

test("testnet plan conclusion is not ready for connection", () => {
  assert.equal(buildTestnetOnlyPlan().conclusion, "design_only_not_ready_for_connection");
});

test("testnet plan forbids order placement", () => {
  assert.equal(buildTestnetOnlyPlan().noMainnetEnforcement.orderPlacementAllowed, false);
});

test("testnet plan includes manual enable component", () => {
  assert.ok(buildTestnetOnlyPlan().architecture.components.includes("manual enable console"));
});

test("testnet audit log forbids credential material", () => {
  assert.ok(buildTestnetOnlyPlan().auditLogSchema.forbiddenFields.includes("credential_material"));
});

