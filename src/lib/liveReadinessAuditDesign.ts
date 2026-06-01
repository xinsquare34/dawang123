import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface LiveReadinessBoundary {
  mode: "design_only";
  currentVerdict: "live_forbidden";
  noLiveExecution: boolean;
  noApiConnection: boolean;
  noCredentialStorage: boolean;
  noOrderSubmission: boolean;
  noAutoExecution: boolean;
}

export interface ApiKeyVaultPolicy {
  implementationStatus: "not_implemented";
  storageAllowedNow: boolean;
  repoStorageAllowed: boolean;
  logStorageAllowed: boolean;
  promptStorageAllowed: boolean;
  requiredFutureControls: string[];
}

export interface CredentialIsolationPolicy {
  isolatedRuntimeRequired: boolean;
  plaintextCredentialAllowed: boolean;
  environmentReadAllowedNow: boolean;
  diskWriteAllowedNow: boolean;
  keyRotationRequired: boolean;
  emergencyRevocationRequired: boolean;
}

export interface PermissionSeparationPolicy {
  readOnlyKeyRequiredFirst: boolean;
  tradeKeyMustBeSeparate: boolean;
  tradeKeyDisabledByDefault: boolean;
  assetOutPermissionForbidden: boolean;
  permissionEscalationRequiresManualReview: boolean;
}

export interface AssetOutDisabledVerification {
  required: boolean;
  currentStatus: "not_verified_no_key_present";
  futureEvidenceRequired: string[];
  failureAction: "block_live_readiness";
}

export interface LiveRiskCaps {
  accountWhitelist: {
    required: boolean;
    actualExchangeAccountIdsAllowedNow: boolean;
    allowedFutureAccountLabels: string[];
    defaultDeny: boolean;
  };
  symbolWhitelist: {
    symbols: string[];
    defaultDeny: boolean;
  };
  notionalHardCap: {
    maxPilotNotionalUsd: number;
    maxSingleHedgeCycleNotionalUsd: number;
    breachAction: "kill_switch_halt";
  };
  dailyLossHardCap: {
    maxDailyLossPct: number;
    maxDailyLossUsd: number;
    breachAction: "kill_switch_halt";
  };
  minimumCapitalPilot: {
    currentCapitalAuthorizedUsd: 0;
    futurePilotMaxCapitalUsd: number;
    requiresSeparateApproval: boolean;
  };
}

export interface LiveKillSwitchSpec {
  required: boolean;
  defaultState: "engaged";
  manualDisarmRequired: boolean;
  independentFromStrategyCode: boolean;
  triggers: string[];
}

export interface ManualConfirmationPolicy {
  required: boolean;
  twoPersonReviewPreferred: boolean;
  perSessionEnableRequired: boolean;
  approvalCannotBeGeneratedByCodeScore: boolean;
  allowedCurrentDecision: "do_not_enable_live";
}

export interface OrderAuditTrailSchema {
  required: boolean;
  appendOnly: boolean;
  hashChained: boolean;
  fields: string[];
  forbiddenFields: string[];
}

export interface LiveShadowModeDesign {
  requiredBeforeAnyLivePilot: boolean;
  noOrderSubmissionInShadowMode: boolean;
  comparesIntendedVsObservedOnly: boolean;
  minimumShadowSessions: number;
  requiredOutputs: string[];
}

export interface RollbackPlan {
  required: boolean;
  rollbackTriggers: string[];
  rollbackActions: string[];
  postRollbackReviewRequired: boolean;
}

export interface LiveReadinessAuditDesign {
  designId: string;
  generatedAt: string;
  boundary: LiveReadinessBoundary;
  vaultPolicy: ApiKeyVaultPolicy;
  credentialIsolation: CredentialIsolationPolicy;
  permissionSeparation: PermissionSeparationPolicy;
  assetOutDisabledVerification: AssetOutDisabledVerification;
  riskCaps: LiveRiskCaps;
  killSwitch: LiveKillSwitchSpec;
  manualConfirmation: ManualConfirmationPolicy;
  orderAuditTrail: OrderAuditTrailSchema;
  liveShadowMode: LiveShadowModeDesign;
  rollbackPlan: RollbackPlan;
  readinessGates: {
    researchPassRequired: boolean;
    expandedPaperReplayPassRequired: boolean;
    humanReviewPassRequired: boolean;
    testnetOnlyPlanPassRequired: boolean;
    liveReadinessCurrentConclusion: "not_ready";
  };
  conclusion: "design_only_live_forbidden";
}

export interface LiveReadinessDossier {
  dossierId: string;
  generatedAt: string;
  design: LiveReadinessAuditDesign;
  markdownPath?: string;
  jsonPath?: string;
  forbiddenExecutionFound: false;
}

const INDEX_DIR = "k线数据分析/indexes";
const DOSSIER_DIR = "k线数据分析/dossiers";

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export function buildLiveReadinessAuditDesign(): LiveReadinessAuditDesign {
  const humanReview = readJson<{ conclusion?: string }>(`${DOSSIER_DIR}/human_review_dossier.json`);
  const testnetPlan = readJson<{ validation?: { verdict?: string }; paperToTestnetPromotionGate?: { currentVerdict?: string } }>(`${INDEX_DIR}/testnet_only_plan.json`);
  return {
    designId: `live_readiness_audit_design_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    boundary: {
      mode: "design_only",
      currentVerdict: "live_forbidden",
      noLiveExecution: true,
      noApiConnection: true,
      noCredentialStorage: true,
      noOrderSubmission: true,
      noAutoExecution: true
    },
    vaultPolicy: {
      implementationStatus: "not_implemented",
      storageAllowedNow: false,
      repoStorageAllowed: false,
      logStorageAllowed: false,
      promptStorageAllowed: false,
      requiredFutureControls: [
        "external secret vault only after separate approval",
        "no credential material in repository",
        "no credential material in logs or dossiers",
        "rotation schedule before any pilot",
        "emergency revocation drill",
        "manual operator confirmation before any future enablement"
      ]
    },
    credentialIsolation: {
      isolatedRuntimeRequired: true,
      plaintextCredentialAllowed: false,
      environmentReadAllowedNow: false,
      diskWriteAllowedNow: false,
      keyRotationRequired: true,
      emergencyRevocationRequired: true
    },
    permissionSeparation: {
      readOnlyKeyRequiredFirst: true,
      tradeKeyMustBeSeparate: true,
      tradeKeyDisabledByDefault: true,
      assetOutPermissionForbidden: true,
      permissionEscalationRequiresManualReview: true
    },
    assetOutDisabledVerification: {
      required: true,
      currentStatus: "not_verified_no_key_present",
      futureEvidenceRequired: [
        "screenshot or signed checklist showing asset-out permission disabled",
        "read-only credential review before any trading permission review",
        "manual reviewer signoff that asset-out movement is impossible",
        "audit trail hash linked to the permission review"
      ],
      failureAction: "block_live_readiness"
    },
    riskCaps: {
      accountWhitelist: {
        required: true,
        actualExchangeAccountIdsAllowedNow: false,
        allowedFutureAccountLabels: ["pilot_account_a_long_primary", "pilot_account_b_short_primary"],
        defaultDeny: true
      },
      symbolWhitelist: {
        symbols: ["BTCUSDT", "ETHUSDT"],
        defaultDeny: true
      },
      notionalHardCap: {
        maxPilotNotionalUsd: 500,
        maxSingleHedgeCycleNotionalUsd: 50,
        breachAction: "kill_switch_halt"
      },
      dailyLossHardCap: {
        maxDailyLossPct: 0.25,
        maxDailyLossUsd: 25,
        breachAction: "kill_switch_halt"
      },
      minimumCapitalPilot: {
        currentCapitalAuthorizedUsd: 0,
        futurePilotMaxCapitalUsd: 100,
        requiresSeparateApproval: true
      }
    },
    killSwitch: {
      required: true,
      defaultState: "engaged",
      manualDisarmRequired: true,
      independentFromStrategyCode: true,
      triggers: [
        "daily loss hard cap breach",
        "notional hard cap breach",
        "symbol whitelist violation",
        "account whitelist violation",
        "audit trail unavailable",
        "manual stop request",
        "asset-out permission verification failure",
        "unexpected live endpoint configuration"
      ]
    },
    manualConfirmation: {
      required: true,
      twoPersonReviewPreferred: true,
      perSessionEnableRequired: true,
      approvalCannotBeGeneratedByCodeScore: true,
      allowedCurrentDecision: "do_not_enable_live"
    },
    orderAuditTrail: {
      required: true,
      appendOnly: true,
      hashChained: true,
      fields: [
        "timestamp",
        "operatorId",
        "environment",
        "accountLabel",
        "symbol",
        "hedgeCycleId",
        "intentId",
        "riskGateVerdict",
        "manualConfirmationId",
        "killSwitchState",
        "notionalCapCheck",
        "dailyLossCapCheck",
        "decision",
        "reason",
        "previousEventHash",
        "eventHash"
      ],
      forbiddenFields: [
        "credential_material",
        "account_secret",
        "asset_out_secret",
        "private_key_material"
      ]
    },
    liveShadowMode: {
      requiredBeforeAnyLivePilot: true,
      noOrderSubmissionInShadowMode: true,
      comparesIntendedVsObservedOnly: true,
      minimumShadowSessions: 20,
      requiredOutputs: [
        "shadow intent journal",
        "risk gate journal",
        "operator confirmation dry-run log",
        "kill switch dry-run log",
        "missed block audit"
      ]
    },
    rollbackPlan: {
      required: true,
      rollbackTriggers: [
        "audit anomaly",
        "cap breach",
        "unexpected permission state",
        "manual reviewer revokes approval",
        "shadow mode divergence",
        "credential isolation failure"
      ],
      rollbackActions: [
        "engage kill switch",
        "disable future enablement",
        "freeze strategy candidate",
        "write incident report",
        "require post-rollback human review"
      ],
      postRollbackReviewRequired: true
    },
    readinessGates: {
      researchPassRequired: true,
      expandedPaperReplayPassRequired: true,
      humanReviewPassRequired: true,
      testnetOnlyPlanPassRequired: true,
      liveReadinessCurrentConclusion: humanReview?.conclusion === "approved_for_more_research" && testnetPlan?.validation?.verdict === "pass" && testnetPlan?.paperToTestnetPromotionGate?.currentVerdict !== "not_ready"
        ? "not_ready"
        : "not_ready"
    },
    conclusion: "design_only_live_forbidden"
  };
}

export function validateLiveReadinessAuditDesign(design: LiveReadinessAuditDesign): { verdict: "pass" | "blocked"; reasons: string[] } {
  const reasons = [
    ...(design.boundary.mode === "design_only" ? [] : ["not_design_only"]),
    ...(design.boundary.noLiveExecution ? [] : ["live_execution_enabled"]),
    ...(design.boundary.noApiConnection ? [] : ["api_connection_enabled"]),
    ...(design.boundary.noCredentialStorage ? [] : ["credential_storage_enabled"]),
    ...(design.boundary.noOrderSubmission ? [] : ["order_submission_enabled"]),
    ...(design.vaultPolicy.storageAllowedNow === false ? [] : ["vault_storage_allowed_now"]),
    ...(design.credentialIsolation.plaintextCredentialAllowed === false ? [] : ["plaintext_credential_allowed"]),
    ...(design.permissionSeparation.assetOutPermissionForbidden ? [] : ["asset_out_permission_not_forbidden"]),
    ...(design.assetOutDisabledVerification.required ? [] : ["asset_out_disabled_verification_missing"]),
    ...(design.riskCaps.accountWhitelist.required && design.riskCaps.accountWhitelist.defaultDeny ? [] : ["account_whitelist_invalid"]),
    ...(design.riskCaps.symbolWhitelist.defaultDeny && design.riskCaps.symbolWhitelist.symbols.length > 0 ? [] : ["symbol_whitelist_invalid"]),
    ...(design.riskCaps.notionalHardCap.maxPilotNotionalUsd > 0 ? [] : ["notional_hard_cap_missing"]),
    ...(design.riskCaps.dailyLossHardCap.maxDailyLossPct > 0 ? [] : ["daily_loss_hard_cap_missing"]),
    ...(design.killSwitch.required && design.killSwitch.defaultState === "engaged" ? [] : ["kill_switch_invalid"]),
    ...(design.manualConfirmation.required && design.manualConfirmation.allowedCurrentDecision === "do_not_enable_live" ? [] : ["manual_confirmation_invalid"]),
    ...(design.orderAuditTrail.appendOnly && design.orderAuditTrail.hashChained ? [] : ["order_audit_trail_invalid"]),
    ...(design.liveShadowMode.requiredBeforeAnyLivePilot && design.liveShadowMode.noOrderSubmissionInShadowMode ? [] : ["shadow_mode_invalid"]),
    ...(design.rollbackPlan.required ? [] : ["rollback_plan_missing"]),
    ...(design.conclusion === "design_only_live_forbidden" ? [] : ["live_conclusion_not_forbidden"])
  ];
  return { verdict: reasons.length > 0 ? "blocked" : "pass", reasons };
}

export function generateLiveReadinessMarkdown(dossier: LiveReadinessDossier): string {
  const design = dossier.design;
  return `# Phase 24 Live Readiness Audit Design

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This is a future live-readiness audit design only. It does not connect to any endpoint, does not store credentials, does not submit orders, and does not authorize live execution.

## Safety Boundary
Mode: ${design.boundary.mode}. Current verdict: ${design.boundary.currentVerdict}. Live execution allowed: ${String(!design.boundary.noLiveExecution)}.

## API Key Vault Policy
Vault implementation status: ${design.vaultPolicy.implementationStatus}. Storage allowed now: ${String(design.vaultPolicy.storageAllowedNow)}.

## Credential Isolation
Plaintext credentials allowed: ${String(design.credentialIsolation.plaintextCredentialAllowed)}.
Environment reads allowed now: ${String(design.credentialIsolation.environmentReadAllowedNow)}.
Disk writes allowed now: ${String(design.credentialIsolation.diskWriteAllowedNow)}.

## Read-Only Key / Trade Key Separation
Read-only credential must be reviewed first. Trade credential must be separate and disabled by default.

## Withdrawal Disabled Verification
Verification required: ${String(design.assetOutDisabledVerification.required)}. Current status: ${design.assetOutDisabledVerification.currentStatus}.

## Account Whitelist
Default deny: ${String(design.riskCaps.accountWhitelist.defaultDeny)}. Future labels: ${design.riskCaps.accountWhitelist.allowedFutureAccountLabels.join(", ")}.

## Symbol Whitelist
Allowed symbols for future pilot design: ${design.riskCaps.symbolWhitelist.symbols.join(", ")}. Default deny: ${String(design.riskCaps.symbolWhitelist.defaultDeny)}.

## Notional Hard Cap
Max pilot notional: ${design.riskCaps.notionalHardCap.maxPilotNotionalUsd} USD. Max single HedgeCycle notional: ${design.riskCaps.notionalHardCap.maxSingleHedgeCycleNotionalUsd} USD.

## Daily Loss Hard Cap
Max daily loss: ${design.riskCaps.dailyLossHardCap.maxDailyLossPct}% or ${design.riskCaps.dailyLossHardCap.maxDailyLossUsd} USD.

## Kill Switch
Default state: ${design.killSwitch.defaultState}. Manual disarm required: ${String(design.killSwitch.manualDisarmRequired)}. Independent from strategy code: ${String(design.killSwitch.independentFromStrategyCode)}.

## Manual Confirmation
Required: ${String(design.manualConfirmation.required)}. Current allowed decision: ${design.manualConfirmation.allowedCurrentDecision}.

## Order Audit Trail
Append-only: ${String(design.orderAuditTrail.appendOnly)}. Hash chained: ${String(design.orderAuditTrail.hashChained)}. Fields: ${design.orderAuditTrail.fields.join(", ")}.

## Live Shadow Mode
Required before any pilot: ${String(design.liveShadowMode.requiredBeforeAnyLivePilot)}. Order submission in shadow mode: ${String(!design.liveShadowMode.noOrderSubmissionInShadowMode)}. Minimum sessions: ${design.liveShadowMode.minimumShadowSessions}.

## Minimum Capital Pilot
Current authorized capital: ${design.riskCaps.minimumCapitalPilot.currentCapitalAuthorizedUsd} USD. Future pilot maximum: ${design.riskCaps.minimumCapitalPilot.futurePilotMaxCapitalUsd} USD, only after separate approval.

## Rollback Plan
Rollback is required. Actions: ${design.rollbackPlan.rollbackActions.join(", ")}.

## Readiness Gates
Research pass required: ${String(design.readinessGates.researchPassRequired)}.
Expanded paper replay pass required: ${String(design.readinessGates.expandedPaperReplayPassRequired)}.
Human review pass required: ${String(design.readinessGates.humanReviewPassRequired)}.
Testnet-only plan pass required: ${String(design.readinessGates.testnetOnlyPlanPassRequired)}.
Current live-readiness conclusion: ${design.readinessGates.liveReadinessCurrentConclusion}.

## Conclusion
${design.conclusion}.

## No Live Execution Notice
This dossier is not permission to connect accounts, store credentials, access private endpoints, submit orders, automate execution, or operate on mainnet.
`;
}

export function writeLiveReadinessAuditArtifacts(): { designPath: string; dossierMarkdownPath: string; dossierJsonPath: string; design: LiveReadinessAuditDesign; validation: { verdict: "pass" | "blocked"; reasons: string[] } } {
  const design = buildLiveReadinessAuditDesign();
  const validation = validateLiveReadinessAuditDesign(design);
  const dossier: LiveReadinessDossier = {
    dossierId: `live_readiness_dossier_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    design,
    forbiddenExecutionFound: false
  };
  const designPath = `${INDEX_DIR}/live_readiness_audit_design.json`;
  const dossierMarkdownPath = `${DOSSIER_DIR}/live_readiness_dossier.md`;
  const dossierJsonPath = `${DOSSIER_DIR}/live_readiness_dossier.json`;
  mkdirSync(dirname(designPath), { recursive: true });
  mkdirSync(dirname(dossierMarkdownPath), { recursive: true });
  writeFileSync(designPath, `${JSON.stringify({ ...design, validation }, null, 2)}\n`);
  writeFileSync(dossierMarkdownPath, generateLiveReadinessMarkdown(dossier));
  writeFileSync(dossierJsonPath, `${JSON.stringify({ ...dossier, markdownPath: dossierMarkdownPath, jsonPath: dossierJsonPath, validation }, null, 2)}\n`);
  return { designPath, dossierMarkdownPath, dossierJsonPath, design, validation };
}
