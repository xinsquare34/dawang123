import test from "node:test";
import assert from "node:assert/strict";
import { assertVirtualResearchDualAccounts, createDefaultDualAccountConfig, DUAL_ACCOUNT_SAFETY_FLAGS, validateDualAccountConfig } from "../src/lib/dualAccountModel.ts";

test("dual account model defaults Account A long and Account B short", () => {
  const config = createDefaultDualAccountConfig();
  assert.equal(config.accountA.role, "long_primary");
  assert.equal(config.accountB.role, "short_primary");
});

test("dual account model validates research-only default config", () => {
  assert.equal(validateDualAccountConfig(createDefaultDualAccountConfig()).verdict, "pass");
});

test("dual account model blocks duplicated account ids", () => {
  const config = createDefaultDualAccountConfig({ accountB: { ...createDefaultDualAccountConfig().accountB, accountId: "virtual_account_a" } });
  assert.equal(validateDualAccountConfig(config).verdict, "blocked");
});

test("dual account model blocks credential-like fields", () => {
  const config = createDefaultDualAccountConfig({ accountA: { ...createDefaultDualAccountConfig().accountA, exchangeAccountId: "bad" } as never });
  assert.ok(validateDualAccountConfig(config).blockingReasons.some((reason) => reason.includes("credential_like_field_blocked")));
});

test("dual account model exposes fixed safety flags", () => {
  assert.equal(DUAL_ACCOUNT_SAFETY_FLAGS.dualAccountLiveExecutionAllowed, false);
  assert.equal(DUAL_ACCOUNT_SAFETY_FLAGS.hedgeCycleAccountingRequired, true);
  assert.doesNotThrow(() => assertVirtualResearchDualAccounts(createDefaultDualAccountConfig()));
});
