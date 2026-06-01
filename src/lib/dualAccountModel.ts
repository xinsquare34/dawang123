export type DualAccountMode = "research_only" | "paper_replay" | "testnet_ready_plan";
export type DualAccountRole = "long_primary" | "short_primary" | "hedge_leg" | "protection_leg" | "disabled";
export type DualAccountAllowedSide = "long_only" | "short_only" | "both_research_only" | "none";

export interface DualAccountCostModel {
  makerFeeRate: number;
  takerFeeRate: number;
}

export interface DualAccountRebateModel {
  rebateRate: number;
  notes: string;
}

export interface DualAccountFundingModel {
  fundingRate: number;
}

export interface DualAccountSlippageModel {
  slippagePct: number;
}

export interface DualAccountLatencyProfile {
  expectedDelayBars: number;
  maxDelayBars: number;
}

export interface DualAccountRiskBudget {
  maxVirtualNotional: number;
  maxVirtualLoss: number;
  maxNetExposurePct: number;
}

export interface DualAccount {
  accountId: string;
  label: string;
  role: DualAccountRole;
  allowedSide: DualAccountAllowedSide;
  feeModel: DualAccountCostModel;
  rebateModel: DualAccountRebateModel;
  fundingModel: DualAccountFundingModel;
  slippageModel: DualAccountSlippageModel;
  latencyProfile: DualAccountLatencyProfile;
  maxVirtualNotional: number;
  maxVirtualLoss: number;
  riskBudget: DualAccountRiskBudget;
}

export interface DualAccountConfig {
  accountA: DualAccount;
  accountB: DualAccount;
  createdAt: string;
  mode: DualAccountMode;
  noLiveExecution: true;
}

export interface DualAccountValidationReport {
  verdict: "pass" | "blocked";
  warnings: string[];
  blockingReasons: string[];
}

export const DUAL_ACCOUNT_SAFETY_FLAGS = Object.freeze({
  dualAccountLiveExecutionAllowed: false,
  dualAccountCredentialAllowed: false,
  dualAccountRealExecutionAllowed: false,
  hedgeCycleAccountingRequired: true,
  singleLegPrimaryRankingBlocked: true
});

export function createDefaultDualAccountConfig(overrides: Partial<DualAccountConfig> = {}): DualAccountConfig {
  const baseFee = { makerFeeRate: 0.0002, takerFeeRate: 0.0005 };
  const baseRebate = { rebateRate: 0.6, notes: "60% rebate is a cost scenario, not alpha." };
  const accountA: DualAccount = {
    accountId: "virtual_account_a",
    label: "Account A",
    role: "long_primary",
    allowedSide: "long_only",
    feeModel: baseFee,
    rebateModel: baseRebate,
    fundingModel: { fundingRate: 0 },
    slippageModel: { slippagePct: 0.0005 },
    latencyProfile: { expectedDelayBars: 0, maxDelayBars: 1 },
    maxVirtualNotional: 100000,
    maxVirtualLoss: 2000,
    riskBudget: { maxVirtualNotional: 100000, maxVirtualLoss: 2000, maxNetExposurePct: 0.2 }
  };
  const accountB: DualAccount = {
    ...accountA,
    accountId: "virtual_account_b",
    label: "Account B",
    role: "short_primary",
    allowedSide: "short_only"
  };
  return {
    accountA,
    accountB,
    createdAt: new Date().toISOString(),
    mode: "research_only",
    noLiveExecution: true,
    ...overrides
  };
}

function hasCredentialLikeKey(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  return Object.keys(value as Record<string, unknown>).some((key) => /credential|accounttoken|access|realaccount|exchangeaccount/i.test(key));
}

function validateAccount(account: DualAccount, expectedSide: DualAccountAllowedSide): string[] {
  const reasons: string[] = [];
  if (!account.accountId || !account.label) reasons.push("account_identity_missing");
  if (account.allowedSide !== expectedSide && account.allowedSide !== "both_research_only") reasons.push(`allowed_side_invalid:${account.accountId}`);
  if (account.maxVirtualNotional <= 0 || account.maxVirtualLoss <= 0) reasons.push(`virtual_limits_invalid:${account.accountId}`);
  if (hasCredentialLikeKey(account)) reasons.push(`credential_like_field_blocked:${account.accountId}`);
  return reasons;
}

export function validateDualAccountConfig(config: DualAccountConfig): DualAccountValidationReport {
  const blockingReasons = [
    ...(config.noLiveExecution === true ? [] : ["no_live_execution_flag_not_true"]),
    ...(config.accountA ? [] : ["account_a_missing"]),
    ...(config.accountB ? [] : ["account_b_missing"]),
    ...(config.accountA ? validateAccount(config.accountA, "long_only") : []),
    ...(config.accountB ? validateAccount(config.accountB, "short_only") : [])
  ];
  if (config.accountA?.accountId === config.accountB?.accountId) blockingReasons.push("dual_accounts_not_isolated");
  const warnings = [
    ...(config.mode === "testnet_ready_plan" ? ["testnet_ready_is_plan_only"] : []),
    ...(config.accountA?.rebateModel.rebateRate === 0.6 || config.accountB?.rebateModel.rebateRate === 0.6 ? ["rebate_is_cost_scenario_not_alpha"] : [])
  ];
  return { verdict: blockingReasons.length > 0 ? "blocked" : "pass", warnings, blockingReasons };
}

export function assertVirtualResearchDualAccounts(config: DualAccountConfig): void {
  const validation = validateDualAccountConfig(config);
  if (validation.verdict === "blocked") throw new Error(`dual_account_config_blocked:${validation.blockingReasons.join(",")}`);
}
