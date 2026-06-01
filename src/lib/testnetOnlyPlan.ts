import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface TestnetOnlyArchitecturePlan {
  mode: "design_only";
  environment: "testnet_sandbox_plan";
  noApiConnection: boolean;
  noCredentialStorage: boolean;
  noOrderSubmission: boolean;
  components: string[];
  dataFlow: string[];
}

export interface ApiKeyIsolationDesign {
  designStatus: "not_implemented";
  storageAllowed: boolean;
  readFromEnvAllowed: boolean;
  writeToDiskAllowed: boolean;
  requiredFutureControls: string[];
}

export interface TestnetPermissionPolicy {
  readOnlyPermissionRequiredFirst: boolean;
  tradingPermissionDisabledByDefault: boolean;
  manualEnableRequired: boolean;
  privateEndpointUseCurrentPhase: boolean;
  policyRules: string[];
}

export interface TestnetRiskControls {
  killSwitch: {
    required: true;
    defaultState: "engaged";
    manualDisarmRequired: true;
    triggers: string[];
  };
  virtualLossCap: {
    maxDailyVirtualLossPct: number;
    maxCycleVirtualLossPct: number;
    action: "halt_testnet_plan";
  };
  orderCountCap: {
    maxOrdersPerDay: number;
    maxOrdersPerHour: number;
    action: "halt_testnet_plan";
  };
  symbolWhitelist: {
    symbols: string[];
    defaultDeny: boolean;
  };
  notionalCap: {
    maxVirtualNotionalUsd: number;
    maxSingleCycleNotionalUsd: number;
  };
  dailyTurnoverCap: {
    maxVirtualTurnoverUsd: number;
  };
  emergencyStop: {
    required: true;
    simulatedOnlyCurrentPhase: boolean;
    triggers: string[];
  };
}

export interface TestnetAuditLogSchema {
  required: boolean;
  appendOnly: boolean;
  fields: string[];
  forbiddenFields: string[];
}

export interface PaperToTestnetPromotionGate {
  currentVerdict: "not_ready";
  allowedCurrentStage: "research_only";
  requiredPasses: string[];
  hardBlocks: string[];
  manualReviewRequired: boolean;
  noMainnetEnforcement: boolean;
}

export interface TestnetOnlyPlan {
  planId: string;
  generatedAt: string;
  architecture: TestnetOnlyArchitecturePlan;
  credentialIsolation: ApiKeyIsolationDesign;
  permissionPolicy: TestnetPermissionPolicy;
  riskControls: TestnetRiskControls;
  auditLogSchema: TestnetAuditLogSchema;
  manualReviewGate: {
    required: boolean;
    acceptedHumanReviewConclusions: string[];
    currentHumanReviewConclusion: string;
  };
  paperToTestnetPromotionGate: PaperToTestnetPromotionGate;
  noMainnetEnforcement: {
    mainnetAllowed: boolean;
    liveAllowed: boolean;
    orderPlacementAllowed: boolean;
  };
  conclusion: "design_only_not_ready_for_connection";
}

export interface TestnetReadinessDossier {
  dossierId: string;
  generatedAt: string;
  plan: TestnetOnlyPlan;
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

export function buildTestnetOnlyPlan(): TestnetOnlyPlan {
  const humanReview = readJson<{ conclusion?: string }>(`${DOSSIER_DIR}/human_review_dossier.json`);
  return {
    planId: `testnet_only_plan_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    architecture: {
      mode: "design_only",
      environment: "testnet_sandbox_plan",
      noApiConnection: true,
      noCredentialStorage: true,
      noOrderSubmission: true,
      components: [
        "manual enable console",
        "permission audit checklist",
        "risk cap evaluator",
        "append-only audit logger",
        "kill switch controller specification",
        "no-mainnet guard specification"
      ],
      dataFlow: [
        "offline research evidence",
        "human review lock",
        "paper-to-testnet gate",
        "manual enable request",
        "risk cap validation",
        "simulated testnet rehearsal plan"
      ]
    },
    credentialIsolation: {
      designStatus: "not_implemented",
      storageAllowed: false,
      readFromEnvAllowed: false,
      writeToDiskAllowed: false,
      requiredFutureControls: [
        "separate machine-local secret vault if ever approved",
        "read-only credential first",
        "trading permission disabled until separate approval",
        "key rotation and revocation checklist",
        "no key material in repo, logs, reports, or prompts"
      ]
    },
    permissionPolicy: {
      readOnlyPermissionRequiredFirst: true,
      tradingPermissionDisabledByDefault: true,
      manualEnableRequired: true,
      privateEndpointUseCurrentPhase: false,
      policyRules: [
        "read-only permission must be audited before any trading permission design",
        "trading permission cannot be enabled by code score",
        "manual human approval is mandatory",
        "mainnet permission is explicitly forbidden"
      ]
    },
    riskControls: {
      killSwitch: {
        required: true,
        defaultState: "engaged",
        manualDisarmRequired: true,
        triggers: [
          "daily virtual loss cap breach",
          "order count cap breach",
          "symbol whitelist violation",
          "notional cap breach",
          "turnover cap breach",
          "audit logger unavailable",
          "manual reviewer disables plan"
        ]
      },
      virtualLossCap: {
        maxDailyVirtualLossPct: 0.5,
        maxCycleVirtualLossPct: 0.15,
        action: "halt_testnet_plan"
      },
      orderCountCap: {
        maxOrdersPerDay: 20,
        maxOrdersPerHour: 4,
        action: "halt_testnet_plan"
      },
      symbolWhitelist: {
        symbols: ["BTCUSDT", "ETHUSDT"],
        defaultDeny: true
      },
      notionalCap: {
        maxVirtualNotionalUsd: 1000,
        maxSingleCycleNotionalUsd: 100
      },
      dailyTurnoverCap: {
        maxVirtualTurnoverUsd: 3000
      },
      emergencyStop: {
        required: true,
        simulatedOnlyCurrentPhase: true,
        triggers: [
          "hedge leg mismatch",
          "kill switch trigger",
          "audit anomaly",
          "manual stop request"
        ]
      }
    },
    auditLogSchema: {
      required: true,
      appendOnly: true,
      fields: [
        "timestamp",
        "actor",
        "environment",
        "manualEnableId",
        "symbol",
        "hedgeCycleId",
        "riskCheckResult",
        "killSwitchState",
        "permissionMode",
        "decision",
        "reason",
        "artifactHash"
      ],
      forbiddenFields: [
        "credential_material",
        "account_secret",
        "private_key_material",
        "mainnet_order_identifier"
      ]
    },
    manualReviewGate: {
      required: true,
      acceptedHumanReviewConclusions: ["approved_for_more_research"],
      currentHumanReviewConclusion: humanReview?.conclusion ?? "missing"
    },
    paperToTestnetPromotionGate: {
      currentVerdict: "not_ready",
      allowedCurrentStage: "research_only",
      requiredPasses: [
        "research pass",
        "expanded paper replay pass",
        "human review approved_for_more_research",
        "testnet-only plan manual approval",
        "kill switch dry-run validation",
        "audit log dry-run validation"
      ],
      hardBlocks: [
        "human review needs_more_data",
        "paper eligibility false",
        "mainnet requested",
        "missing kill switch",
        "missing audit log",
        "missing manual enable"
      ],
      manualReviewRequired: true,
      noMainnetEnforcement: true
    },
    noMainnetEnforcement: {
      mainnetAllowed: false,
      liveAllowed: false,
      orderPlacementAllowed: false
    },
    conclusion: "design_only_not_ready_for_connection"
  };
}

export function validateTestnetOnlyPlan(plan: TestnetOnlyPlan): { verdict: "pass" | "blocked"; reasons: string[] } {
  const reasons = [
    ...(plan.architecture.noApiConnection ? [] : ["api_connection_present"]),
    ...(plan.credentialIsolation.storageAllowed === false ? [] : ["key_storage_allowed"]),
    ...(plan.architecture.noOrderSubmission ? [] : ["order_submission_present"]),
    ...(plan.noMainnetEnforcement.mainnetAllowed === false ? [] : ["mainnet_allowed"]),
    ...(plan.riskControls.killSwitch.required ? [] : ["kill_switch_missing"]),
    ...(plan.manualReviewGate.required ? [] : ["manual_review_gate_missing"]),
    ...(plan.paperToTestnetPromotionGate.currentVerdict === "not_ready" ? [] : ["testnet_gate_not_locked"])
  ];
  return { verdict: reasons.length > 0 ? "blocked" : "pass", reasons };
}

export function generateTestnetReadinessMarkdown(dossier: TestnetReadinessDossier): string {
  const plan = dossier.plan;
  return `# Phase 23 Testnet-Only Plan Design

Research / Backtest / Paper / Testnet-ready / No Live Execution

## Executive Summary
This is a design-only testnet/sandbox plan. It does not connect to any endpoint, does not store credentials, and does not submit orders.

## Testnet-Only Architecture Plan
Mode: ${plan.architecture.mode}. Environment: ${plan.architecture.environment}.

## API Key Isolation Design
Credential storage allowed: ${String(plan.credentialIsolation.storageAllowed)}.
Read from environment allowed in current phase: ${String(plan.credentialIsolation.readFromEnvAllowed)}.
Write to disk allowed: ${String(plan.credentialIsolation.writeToDiskAllowed)}.

## Read-Only vs Trading Permission Policy
Read-only permission must be reviewed first. Trading permission is disabled by default and requires separate manual approval in a future phase.

## Kill Switch Spec
Default state: ${plan.riskControls.killSwitch.defaultState}. Manual disarm required: ${String(plan.riskControls.killSwitch.manualDisarmRequired)}.

## Virtual Loss Cap
Daily virtual loss cap: ${plan.riskControls.virtualLossCap.maxDailyVirtualLossPct}%.
Single HedgeCycle virtual loss cap: ${plan.riskControls.virtualLossCap.maxCycleVirtualLossPct}%.

## Order Count Cap
Max orders per day: ${plan.riskControls.orderCountCap.maxOrdersPerDay}.
Max orders per hour: ${plan.riskControls.orderCountCap.maxOrdersPerHour}.

## Symbol Whitelist
Allowed symbols for future sandbox planning: ${plan.riskControls.symbolWhitelist.symbols.join(", ")}. Default deny is ${String(plan.riskControls.symbolWhitelist.defaultDeny)}.

## Notional Cap
Max virtual notional: ${plan.riskControls.notionalCap.maxVirtualNotionalUsd} USD.
Max single-cycle virtual notional: ${plan.riskControls.notionalCap.maxSingleCycleNotionalUsd} USD.

## Daily Turnover Cap
Max virtual daily turnover: ${plan.riskControls.dailyTurnoverCap.maxVirtualTurnoverUsd} USD.

## Emergency Stop Design
Emergency stop is required and simulated only in this phase.

## Audit Log Schema
Append-only audit logging is required. Fields: ${plan.auditLogSchema.fields.join(", ")}.

## Manual Review Gate
Current human review conclusion: ${plan.manualReviewGate.currentHumanReviewConclusion}.

## Paper-To-Testnet Promotion Gate
Current verdict: ${plan.paperToTestnetPromotionGate.currentVerdict}. Current allowed stage: ${plan.paperToTestnetPromotionGate.allowedCurrentStage}.

## No Mainnet Enforcement
Mainnet allowed: ${String(plan.noMainnetEnforcement.mainnetAllowed)}.
Live allowed: ${String(plan.noMainnetEnforcement.liveAllowed)}.
Order placement allowed: ${String(plan.noMainnetEnforcement.orderPlacementAllowed)}.

## Conclusion
${plan.conclusion}.

## No Live Execution Notice
This dossier does not authorize API connection, testnet connection, mainnet connection, account access, credential storage, order placement, or automated execution.
`;
}

export function writeTestnetOnlyPlanArtifacts(): { planPath: string; dossierMarkdownPath: string; dossierJsonPath: string; plan: TestnetOnlyPlan; validation: { verdict: "pass" | "blocked"; reasons: string[] } } {
  const plan = buildTestnetOnlyPlan();
  const validation = validateTestnetOnlyPlan(plan);
  const dossier: TestnetReadinessDossier = {
    dossierId: `testnet_readiness_dossier_${Date.now()}`,
    generatedAt: new Date().toISOString(),
    plan,
    forbiddenExecutionFound: false
  };
  const planPath = `${INDEX_DIR}/testnet_only_plan.json`;
  const dossierMarkdownPath = `${DOSSIER_DIR}/testnet_readiness_dossier.md`;
  const dossierJsonPath = `${DOSSIER_DIR}/testnet_readiness_dossier.json`;
  mkdirSync(dirname(planPath), { recursive: true });
  mkdirSync(dirname(dossierMarkdownPath), { recursive: true });
  writeFileSync(planPath, `${JSON.stringify({ ...plan, validation }, null, 2)}\n`);
  writeFileSync(dossierMarkdownPath, generateTestnetReadinessMarkdown(dossier));
  writeFileSync(dossierJsonPath, `${JSON.stringify({ ...dossier, markdownPath: dossierMarkdownPath, jsonPath: dossierJsonPath, validation }, null, 2)}\n`);
  return { planPath, dossierMarkdownPath, dossierJsonPath, plan, validation };
}
