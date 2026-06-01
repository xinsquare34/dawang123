import type { RealDataGateStatus } from "./realDataGate.ts";
import type { LocalBuildClosureChecklist } from "./localBuildClosureChecklist.ts";
import type { StrategyLabResultIndex } from "./strategyLabResultIndex.ts";

export type UserCommandSummaryStatus =
  | "npm_missing"
  | "build_unverified"
  | "waiting_for_real_data"
  | "ready_for_single_lab"
  | "ready_for_batch_lab"
  | "lab_completed";

export interface UserCommandSummary {
  status: UserCommandSummaryStatus;
  commands: string[];
  explanations: string[];
  blockedCommands: string[];
  warnings: string[];
}

export function buildUserCommandSummary(input: {
  npmAvailable?: boolean;
  localBuild?: LocalBuildClosureChecklist;
  realDataGate?: RealDataGateStatus;
  resultIndex?: StrategyLabResultIndex;
} = {}): UserCommandSummary {
  const npmAvailable = input.npmAvailable ?? false;
  const buildVerified = input.localBuild?.frontendVerifiedByUser ?? false;
  const readyCount = input.realDataGate?.readyForTrialCount ?? 0;
  const runCount = input.resultIndex?.runCount ?? 0;
  let status: UserCommandSummaryStatus = "waiting_for_real_data";
  if (!npmAvailable) status = "npm_missing";
  else if (!buildVerified) status = "build_unverified";
  else if (runCount > 0) status = "lab_completed";
  else if (readyCount > 1) status = "ready_for_batch_lab";
  else if (readyCount === 1) status = "ready_for_single_lab";

  const commands = [
    "node -v",
    "npm -v",
    "npm install",
    "npm run typecheck",
    "npm run build",
    "npm run dev",
    "node scripts/prepare-user-offline-data.mjs --input ~/Downloads/BTCUSDT_5m.csv --symbol BTCUSDT --timeframe 5m --exchange user_provided_exchange_name --out data/user_offline/ --preview-rows 5",
    "node scripts/run-single-strategy-lab.mjs --csv data/user_offline/BTCUSDT_5m_user_offline.csv --meta data/user_offline/BTCUSDT_5m_user_offline.meta.json --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/",
    "node scripts/run-batch-strategy-lab.mjs --input-dir data/user_offline/ --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/",
    "node scripts/audit-safety.mjs",
    "node scripts/audit-research.mjs"
  ];
  const blockedCommands = [
    ...(!npmAvailable ? ["npm install", "npm run typecheck", "npm run build", "npm run dev"] : []),
    ...(readyCount === 0 ? ["node scripts/run-single-strategy-lab.mjs ...", "node scripts/run-batch-strategy-lab.mjs ..."] : [])
  ];
  const explanations = [
    "All commands are local-only.",
    "Offline Strategy Lab output is research evidence, not investment advice.",
    "Paper replay is not live execution."
  ];
  const warnings = [
    ...(!npmAvailable ? ["npm_missing_or_unverified"] : []),
    ...(!buildVerified ? ["frontend_build_unverified"] : []),
    ...(readyCount === 0 ? ["waiting_for_real_offline_data"] : [])
  ];
  return { status, commands, explanations, blockedCommands, warnings };
}

export function formatCommandsForDocs(summary: UserCommandSummary): string {
  return [
    `Status: ${summary.status}`,
    "",
    "```bash",
    ...summary.commands,
    "```",
    "",
    ...summary.warnings.map((warning) => `- warning: ${warning}`)
  ].join("\n");
}

export function formatCommandsForDashboard(summary: UserCommandSummary): string {
  return `${summary.status}; next=${summary.commands.at(0) ?? "none"}; warnings=${summary.warnings.join(",") || "none"}`;
}
