import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assertSafetyBoundary, classifyForbiddenKeywordMatch, generateManualLiveTestPlan, SAFE_RESEARCH_BOUNDARY, scanForForbiddenExecutionPaths, validateSafetyBoundary } from "../src/lib/safety.ts";

test("SafetyBoundary fixed defaults are safe and research-only", () => {
  const status = validateSafetyBoundary();
  assert.equal(status.status, "SYSTEM SAFE");
  assert.equal(SAFE_RESEARCH_BOUNDARY.canSubmitOrderNow, false);
  assert.equal(SAFE_RESEARCH_BOUNDARY.noRealOrders, true);
});

test("any dangerous live flag mutation is blocked", () => {
  const status = validateSafetyBoundary({ ...SAFE_RESEARCH_BOUNDARY, canSubmitOrderNow: true });
  assert.equal(status.status, "SYSTEM BLOCKED");
  assert.equal(status.message, "SAFETY BOUNDARY VIOLATION");
  assert.throws(() => assertSafetyBoundary({ ...SAFE_RESEARCH_BOUNDARY, canSubmitOrderNow: true }), /SYSTEM BLOCKED/);
});

test("manual live test plan contains no real order code and no auto trade", () => {
  const plan = generateManualLiveTestPlan(90);
  assert.equal(plan.requiresHumanConfirm, true);
  assert.equal(plan.noAutoTrade, true);
  assert.equal(plan.noRealOrderCodeIncluded, true);
});

test("forbidden execution implementation code triggers BLOCKED scan result", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-scan-blocked-"));
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "src", "bad.ts"), "export function createOrder() { return true; }\n");
  const report = scanForForbiddenExecutionPaths(root);
  assert.equal(report.status, "BLOCKED");
  assert.equal(report.blockedMatches[0]?.keyword, "createOrder");
});

test("documentation and test mentions do not trigger BLOCKED scan result", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-scan-docs-"));
  mkdirSync(join(root, "docs"));
  mkdirSync(join(root, "tests"));
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "docs", "policy.md"), "Forbidden: createOrder, apiKey, washTrade.\n");
  writeFileSync(join(root, "tests", "safety.test.ts"), "assert('submitOrder is forbidden');\n");
  writeFileSync(join(root, "src", "mockExchange.ts"), "export const mock_createOrder = 'mock only createOrder';\n");
  const report = scanForForbiddenExecutionPaths(root);
  assert.equal(report.status, "PASS");
  assert.ok(report.matches.some((match) => match.classification === "documentation_only"));
  assert.ok(report.matches.some((match) => match.classification === "test_only"));
  assert.ok(report.matches.some((match) => match.classification === "mock_only"));
});

test("unknown keyword match is warning and requires manual review", () => {
  const classification = classifyForbiddenKeywordMatch({
    filePath: "src/research-note.ts",
    lineText: "marketBuy pathway",
    keyword: "marketBuy"
  });
  assert.equal(classification, "unknown");
});
