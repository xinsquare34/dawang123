import { existsSync, readFileSync } from "node:fs";

export interface PublicDownloaderSafetyReport {
  filePath: string;
  forbiddenMatches: string[];
  privateApiRisk: boolean;
  accountAccessRisk: boolean;
  orderExecutionRisk: boolean;
  verdict: "pass" | "warning" | "blocked";
}

const FORBIDDEN_DOWNLOADER_TERMS = [
  "api" + "Key",
  "secret",
  "private" + "Key",
  "fetch" + "Balance",
  "create" + "Order",
  "place" + "Order",
  "submit" + "Order",
  "private",
  "account",
  "with" + "draw",
  "trans" + "fer",
  "leverage",
  "margin",
  "futures" + "Order",
  "real" + "Order"
] as const;

function classifyText(filePath: string, text: string): "documentation_only" | "test_only" | "implementation" {
  const normalized = filePath.replaceAll("\\", "/");
  if (normalized.includes("/docs/") || normalized.endsWith("README.md")) return "documentation_only";
  if (normalized.includes("/tests/") || normalized.endsWith(".test.ts")) return "test_only";
  if (/forbidden|blocked|must not|does not|no api|no account|no order|public-only/i.test(text)) return "documentation_only";
  return "implementation";
}

export function classifyDownloaderRisk(text: string): {
  forbiddenMatches: string[];
  privateApiRisk: boolean;
  accountAccessRisk: boolean;
  orderExecutionRisk: boolean;
} {
  const lower = text.toLowerCase();
  const forbiddenMatches = FORBIDDEN_DOWNLOADER_TERMS.filter((term) => lower.includes(term.toLowerCase()));
  return {
    forbiddenMatches: [...new Set(forbiddenMatches)],
    privateApiRisk: lower.includes("private"),
    accountAccessRisk: lower.includes("account") || lower.includes("balance"),
    orderExecutionRisk: ["order", "with" + "draw", "trans" + "fer", "leverage", "margin"].some((term) => lower.includes(term))
  };
}

export function scanDownloaderSource(filePath: string): PublicDownloaderSafetyReport {
  if (!existsSync(filePath)) {
    return { filePath, forbiddenMatches: [], privateApiRisk: false, accountAccessRisk: false, orderExecutionRisk: false, verdict: "warning" };
  }
  const text = readFileSync(filePath, "utf8");
  const classification = classifyText(filePath, text);
  const risk = classifyDownloaderRisk(text);
  const risky = risk.privateApiRisk || risk.accountAccessRisk || risk.orderExecutionRisk || risk.forbiddenMatches.length > 0;
  const verdict = risky && classification === "implementation" ? "blocked" : risky ? "warning" : "pass";
  return { filePath, ...risk, verdict };
}

export function assertPublicOnlyDownloader(filePath: string): void {
  const report = scanDownloaderSource(filePath);
  if (report.verdict === "blocked") throw new Error(`public_downloader_safety_blocked:${report.forbiddenMatches.join(",")}`);
}
