import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { ForbiddenExecutionScanReport, ForbiddenKeywordClassification, ForbiddenKeywordMatch, ForbiddenMode, SafetyBoundary, SafetyMode, SafetyStatus } from "./types.ts";

export const SAFE_RESEARCH_BOUNDARY: SafetyBoundary = Object.freeze({
  canCallExchangeNow: false,
  canSubmitOrderNow: false,
  canUseRealApiKeyNow: false,
  canSelfTradeNow: false,
  canWashTradeNow: false,
  canFarmRebateNow: false,
  canReleaseToLiveNow: false,
  canAutoTradeNow: false,
  noRealOrders: true,
  noExchangeCalls: true,
  manualReviewRequired: true,
  testnetOnly: true,
  researchOnlyDefault: true
});

export const ALLOWED_MODES: SafetyMode[] = [
  "Research",
  "Backtest",
  "Paper",
  "Dry-run",
  "Testnet-ready",
  "Manual Review Candidate"
];

export const FORBIDDEN_MODES: ForbiddenMode[] = [
  "Live Auto Trading",
  "Real Exchange Execution",
  "Rebate Farming",
  "Self Trading"
];

export function validateSafetyBoundary(candidate: Partial<Record<keyof SafetyBoundary, boolean>> = SAFE_RESEARCH_BOUNDARY): SafetyStatus {
  const violations: string[] = [];
  for (const key of Object.keys(SAFE_RESEARCH_BOUNDARY) as Array<keyof SafetyBoundary>) {
    if (candidate[key] !== SAFE_RESEARCH_BOUNDARY[key]) {
      violations.push(`${key} expected ${String(SAFE_RESEARCH_BOUNDARY[key])} but received ${String(candidate[key])}`);
    }
  }

  if (violations.length > 0) {
    return {
      status: "SYSTEM BLOCKED",
      blocked: true,
      message: "SAFETY BOUNDARY VIOLATION",
      violations,
      allowedModes: ALLOWED_MODES,
      forbiddenModes: FORBIDDEN_MODES
    };
  }

  return {
    status: "SYSTEM SAFE",
    blocked: false,
    message: "RESEARCH BOUNDARY VERIFIED",
    violations: [],
    allowedModes: ALLOWED_MODES,
    forbiddenModes: FORBIDDEN_MODES
  };
}

export function assertResearchOnly(candidate: Partial<Record<keyof SafetyBoundary, boolean>> = SAFE_RESEARCH_BOUNDARY): void {
  const result = validateSafetyBoundary(candidate);
  if (result.blocked) {
    throw new Error(`SYSTEM BLOCKED: SAFETY BOUNDARY VIOLATION: ${result.violations.join("; ")}`);
  }
}

export function assertSafetyBoundary(candidate: Partial<Record<keyof SafetyBoundary, boolean>> = SAFE_RESEARCH_BOUNDARY): SafetyStatus {
  const result = validateSafetyBoundary(candidate);
  if (result.blocked) {
    throw new Error(`SYSTEM BLOCKED: SAFETY BOUNDARY VIOLATION: ${result.violations.join("; ")}`);
  }
  return result;
}

export const FORBIDDEN_EXECUTION_KEYWORDS = [
  "createOrder",
  "placeOrder",
  "submitOrder",
  "marketBuy",
  "marketSell",
  "withdraw",
  "transfer",
  "apiKey",
  "secretKey",
  "privateKey",
  "exchange.private",
  "realOrder",
  "liveOrder",
  "selfTrade",
  "washTrade",
  "rebateFarm",
  "ccxt.pro",
  "futuresOrder",
  "setLeverage"
] as const;

const SCANNED_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".csv"] as const;
const SKIPPED_DIRS = new Set(["node_modules", ".next", ".git"]);

function hasScannedExtension(filePath: string): boolean {
  return SCANNED_EXTENSIONS.some((extension) => filePath.endsWith(extension));
}

function collectFiles(root: string): string[] {
  const files: string[] = [];
  if (!existsSync(root)) return files;
  for (const entry of readdirSync(root)) {
    if (SKIPPED_DIRS.has(entry)) continue;
    const fullPath = join(root, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) files.push(...collectFiles(fullPath));
    else if (stats.isFile() && hasScannedExtension(fullPath)) files.push(fullPath);
  }
  return files;
}

export function classifyForbiddenKeywordMatch(input: {
  filePath: string;
  lineText: string;
  keyword: string;
}): ForbiddenKeywordClassification {
  const normalizedPath = input.filePath.replaceAll("\\", "/");
  const lower = input.lineText.toLowerCase();
  if (normalizedPath.endsWith("src/lib/safety.ts") && input.lineText.trim().startsWith("\"")) return "documentation_only";
  if (normalizedPath.includes("/docs/") || normalizedPath.startsWith("docs/") || normalizedPath.endsWith("README.md")) return "documentation_only";
  if (normalizedPath.includes("/tests/") || normalizedPath.endsWith(".test.ts")) return "test_only";
  if (normalizedPath.includes("/mock") || normalizedPath.includes("/data/") || normalizedPath.includes("mockData.ts")) return "mock_only";
  if (
    lower.includes("forbidden") ||
    lower.includes("blocked") ||
    lower.includes("prohibited") ||
    lower.includes("does not") ||
    lower.includes("no real") ||
    lower.includes("not include") ||
    lower.includes("fixed false") ||
    lower.includes("required: false") ||
    lower.includes("included: false") ||
    lower.includes("required = false") ||
    lower.includes("included = false") ||
    lower.includes("assert") ||
    lower.includes("keyword")
  ) {
    return "documentation_only";
  }
  if (/\b(function|const|let|var|class)\s+/.test(input.lineText) || /=>/.test(input.lineText) || input.lineText.includes(`${input.keyword}(`)) {
    return "forbidden_implementation";
  }
  return "unknown";
}

export function scanForForbiddenExecutionPaths(projectRoot = "."): ForbiddenExecutionScanReport {
  const matches: ForbiddenKeywordMatch[] = [];
  for (const filePath of collectFiles(projectRoot)) {
    const relativePath = relative(projectRoot, filePath);
    const text = readFileSync(filePath, "utf8");
    const lines = text.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const lineText = lines[index] ?? "";
      for (const keyword of FORBIDDEN_EXECUTION_KEYWORDS) {
        if (!lineText.includes(keyword)) continue;
        matches.push({
          keyword,
          filePath: relativePath,
          line: index + 1,
          classification: classifyForbiddenKeywordMatch({ filePath: relativePath, lineText, keyword }),
          text: lineText.trim()
        });
      }
    }
  }
  const blockedMatches = matches.filter((match) => match.classification === "forbidden_implementation");
  const warningMatches = matches.filter((match) => match.classification === "unknown");
  const status = blockedMatches.length > 0 ? "BLOCKED" : warningMatches.length > 0 ? "WARNING" : "PASS";
  return {
    status,
    matches,
    blockedMatches,
    warningMatches,
    notes: matches
      .filter((match) => match.classification !== "forbidden_implementation")
      .map((match) => `${match.filePath}:${match.line} ${match.keyword} classified as ${match.classification}`)
  };
}

export interface ManualLiveTestPlan {
  title: string;
  status: "Manual Review Candidate";
  requiresHumanConfirm: true;
  maxSingleTradeRiskPct: number;
  maxDailyLossPct: number;
  killSwitchRequired: true;
  noAutoTrade: true;
  noRealOrderCodeIncluded: true;
  allowedOnlyAfter: string[];
  prohibited: string[];
}

export function generateManualLiveTestPlan(score: number): ManualLiveTestPlan {
  assertResearchOnly();
  const allowedOnlyAfter = [
    "independent human review",
    "paper replay stability",
    "testnet-only rehearsal",
    "exchange compliance review",
    "explicit manual confirmation"
  ];
  const prohibited = [
    "automatic live execution",
    "real API key storage",
    "self-trading",
    "wash trading",
    "rebate farming",
    "high leverage"
  ];

  return {
    title: score >= 85 ? "Manual Small Test Plan Candidate" : "Observation Only Plan",
    status: "Manual Review Candidate",
    requiresHumanConfirm: true,
    maxSingleTradeRiskPct: score >= 85 ? 0.25 : 0,
    maxDailyLossPct: score >= 85 ? 0.5 : 0,
    killSwitchRequired: true,
    noAutoTrade: true,
    noRealOrderCodeIncluded: true,
    allowedOnlyAfter,
    prohibited
  };
}
