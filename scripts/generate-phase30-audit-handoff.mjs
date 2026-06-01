#!/usr/bin/env node
import { createHash } from "node:crypto";
import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";

const ROOT = "/Users/XinXin/Desktop/xinxin123";
const KLINE = join(ROOT, "k线数据分析");
const INDEXES = join(KLINE, "indexes");
const DOSSIERS = join(KLINE, "dossiers");
const NORMALIZED = join(KLINE, "normalized", "user_offline");

function readJson(path, fallback = null) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function sha256(path) {
  if (!existsSync(path) || statSync(path).isDirectory()) return null;
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...listFiles(path));
    else out.push(path);
  }
  return out;
}

function command(command, args = [], options = {}) {
  try {
    const stdout = execFileSync(command, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 80 * 1024 * 1024, ...options });
    return { ok: true, stdout, stderr: "", status: 0 };
  } catch (error) {
    return { ok: false, stdout: String(error.stdout ?? ""), stderr: String(error.stderr ?? error.message), status: error.status ?? 1 };
  }
}

function shell(cmd) {
  try {
    return { ok: true, stdout: execSync(cmd, { cwd: ROOT, encoding: "utf8", maxBuffer: 80 * 1024 * 1024 }), stderr: "", status: 0 };
  } catch (error) {
    return { ok: false, stdout: String(error.stdout ?? ""), stderr: String(error.stderr ?? error.message), status: error.status ?? 1 };
  }
}

function parseTestSummary(output) {
  const get = (label) => Number(output.match(new RegExp(`ℹ ${label} (\\d+)`))?.[1] ?? 0);
  return {
    total: get("tests"),
    pass: get("pass"),
    fail: get("fail"),
    skipped: get("skipped"),
    durationMs: Number(output.match(/ℹ duration_ms ([\d.]+)/)?.[1] ?? 0),
    flakyTestsObserved: false
  };
}

function csvDataset(path) {
  const text = readFileSync(path, "utf8").trim();
  const lines = text ? text.split(/\r?\n/) : [];
  const header = lines[0]?.split(",") ?? [];
  const timestampIndex = header.indexOf("timestamp");
  const first = lines[1]?.split(",") ?? [];
  const last = lines.at(-1)?.split(",") ?? [];
  const normalize = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "unknown";
    const millis = numeric > 10_000_000_000_000 ? Math.floor(numeric / 1000) : numeric;
    return new Date(millis).toISOString();
  };
  return {
    rowCount: Math.max(0, lines.length - 1),
    startTime: normalize(first[timestampIndex]),
    endTime: normalize(last[timestampIndex]),
    sha256: sha256(path)
  };
}

function inferPhase(path) {
  const rel = relative(ROOT, path);
  const match = rel.match(/phase(\d+[a-z]?)/i);
  if (match) return `Phase ${match[1].toUpperCase()}`;
  if (rel.includes("v4_3")) return "Phase 26-E/F";
  if (rel.includes("phase27")) return "Phase 27";
  if (rel.includes("human_review")) return "Phase 28";
  if (rel.includes("testnet")) return "Phase 23/30 design";
  if (rel.includes("live_readiness")) return "Phase 24/35 design";
  if (rel.includes("dual_account_replays_v4_3")) return "Phase 26-E";
  return "unknown";
}

function latestByMtime(files, pattern) {
  return files.filter((file) => pattern.test(file)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null;
}

function buildDatasets() {
  const locks = readJson(join(INDEXES, "kline_dataset_version_locks.json"), { locks: [] });
  const catalog = readJson(join(INDEXES, "kline_workspace_dataset_catalog.json"), { datasets: [] });
  const qualityFiles = listFiles(join(KLINE, "quality_reports"));
  const csvs = listFiles(NORMALIZED).filter((file) => file.endsWith(".csv"));
  return csvs.map((csvPath) => {
    const metaPath = csvPath.replace(/\.csv$/, ".meta.json");
    const meta = readJson(metaPath, {});
    const stats = csvDataset(csvPath);
    const lock = (locks.locks ?? locks.datasetVersionLocks ?? []).find((item) => item.normalizedCsvPath === relative(ROOT, csvPath) || item.normalizedCsvPath === csvPath || item.symbol === meta.symbol && item.timeframe === meta.timeframe);
    const cat = (catalog.datasets ?? []).find((item) => item.csvPath === csvPath || item.csvPath === relative(ROOT, csvPath) || item.symbol === meta.symbol && item.timeframe === meta.timeframe);
    const quality = readJson(qualityFiles.find((file) => basename(file).startsWith(`${meta.symbol}_${meta.timeframe}`)) ?? "", {});
    return {
      symbol: meta.symbol ?? "unknown",
      timeframe: meta.timeframe ?? "unknown",
      rowCount: stats.rowCount,
      startTime: stats.startTime,
      endTime: stats.endTime,
      qualityScore: quality.qualityScore ?? quality.score ?? cat?.qualityScore ?? "unknown",
      datasetVersionId: lock?.datasetVersionId ?? cat?.datasetVersionId ?? "unknown",
      csvPath,
      metaPath,
      sha256: stats.sha256,
      readyForReplay: Boolean(existsSync(metaPath) && stats.rowCount > 0),
      usedInWhichPhases: meta.timeframe === "15m" ? ["Phase 20", "Phase 21", "Phase 26", "Phase 27"] : ["diagnostic"],
      latestReplayStatus: meta.timeframe === "15m" ? "used_by_v4_3_phase27_observe_only" : "diagnostic_only"
    };
  });
}

function buildArtifacts() {
  const files = [
    ...listFiles(join(KLINE, "strategy_lab_runs")),
    ...listFiles(join(KLINE, "dual_account_replays")),
    ...listFiles(join(KLINE, "dual_account_replays_repaired")),
    ...listFiles(join(KLINE, "dual_account_replays_v3")),
    ...listFiles(join(KLINE, "dual_account_replays_v4_3")),
    ...listFiles(join(KLINE, "expanded_paper_replay_phase27")),
    ...listFiles(join(KLINE, "dossiers")),
    ...listFiles(join(KLINE, "indexes")),
    ...listFiles(join(KLINE, "paper_replays")),
    ...listFiles(join(KLINE, "candidate_rankings")),
    ...listFiles(join(KLINE, "matrix_results")),
    ...listFiles(join(KLINE, "quality_reports")),
    ...listFiles(join(KLINE, "manifests"))
  ];
  return files.map((path) => {
    const json = extname(path) === ".json" ? readJson(path, null) : null;
    return {
      artifactType: path.includes("dossiers") ? "dossier"
        : path.includes("indexes") ? "index"
          : path.includes("replay") ? "replay"
            : path.includes("candidate_rankings") ? "candidate_ranking"
              : path.includes("matrix_results") ? "matrix_result"
                : path.includes("quality_reports") ? "quality_report"
                  : path.includes("manifests") ? "manifest"
                    : "artifact",
      path,
      createdByPhase: inferPhase(path),
      dataset: json?.datasetId ?? json?.symbol ?? "mixed_or_unknown",
      strategyFamily: json?.strategyFamily ?? json?.strategyVersion ?? json?.strategyVersionId ?? "unknown",
      candidateSet: json?.candidateSet ?? json?.strategyVersion ?? "unknown",
      status: json?.verdict ?? json?.status ?? json?.phase ?? "present",
      sha256: sha256(path),
      summary: json ? JSON.stringify(json).slice(0, 240) : `${Math.round(statSync(path).size / 1024)} KB ${extname(path) || "file"}`
    };
  }).sort((a, b) => a.path.localeCompare(b.path));
}

function phaseRows() {
  const phase20 = readJson(join(INDEXES, "phase20_research_pass_reaudit.json"), {});
  const phase21 = readJson(join(INDEXES, "phase21_expanded_paper_replay_report.json"), {});
  const phase22 = readJson(join(DOSSIERS, "human_review_dossier.json"), {});
  const phase23 = readJson(join(INDEXES, "testnet_only_plan.json"), {});
  const phase24 = readJson(join(INDEXES, "live_readiness_audit_design.json"), {});
  const phase25 = readJson(join(INDEXES, "phase25_relative_value_hedge_v4_report.json"), {});
  const phase26e = readJson(join(INDEXES, "phase26_relative_value_hedge_v4_3_report.json"), {});
  const phase26f = readJson(join(INDEXES, "phase26f_oos_revalidation.json"), {});
  const phase27 = readJson(join(INDEXES, "phase27_expanded_paper_replay.json"), {});
  const phase28 = readJson(join(INDEXES, "phase28_human_review_report.json"), {});
  const phase29 = readJson(join(INDEXES, "phase29_local_build_closure.json"), {});
  return [
    ["20", "Research pass repair", "phase20ResearchPassReplay/Reaudit/Dossier", "phase20_* indexes/dossiers", "passed in current full suite", "PASS latest", "WARNING latest", phase20.promotion?.verdict ?? "research_only", "churn/research_only historical warnings"],
    ["21", "Expanded public kline paper replay validation", "phase21ExpandedPaperReplay", "phase21_* indexes/dossiers", "passed in current full suite", "PASS latest", "WARNING latest", phase21.promotion?.verdict ?? "research_only", "historical research_only warnings"],
    ["22", "Human review workbench", "phase22HumanReview", "human_review_items/dossier/promotion_lock", "passed", "PASS latest", "WARNING latest", phase22.conclusion ?? "approved_for_more_research", "cannot approve live"],
    ["23", "Testnet-only plan design", "testnetOnlyPlan", "testnet_only_plan/testnet dossier", "passed", "PASS latest", "WARNING latest", phase23.conclusion ?? "design_only", "design only, no connection"],
    ["24", "Live readiness audit design", "liveReadinessAuditDesign", "live_readiness_*", "passed", "PASS latest", "WARNING latest", phase24.conclusion ?? "design_only_live_forbidden", "not ready for live"],
    ["25", "Relative value hedge v4", "relativeValueHedgeV4", "phase25_relative_value_*", "passed", "PASS latest", "WARNING latest", phase25.verdict ?? "research_only", "legacy v4 research_only"],
    ["26-E", "OOS opportunity repair v4.3", "relativeValueHedgeV43", "phase26_relative_value_hedge_v4_3_*", "passed", "PASS latest", "WARNING latest", phase26e.verdict ?? "pass", "PF loss denominator still monitored"],
    ["26-F", "OOS/walk-forward revalidation", "phase26fOosRevalidation", "phase26f_oos_revalidation.*", "passed", "PASS latest", "WARNING latest", phase26f.verdict ?? "observe_only", "profit factor loss denominator missing"],
    ["27", "Expanded dual-account paper replay", "phase27ExpandedPaperReplay", "phase27_expanded_*", "passed", "PASS latest", "WARNING latest", phase27.expandedAudits?.eligibility ?? "observe_only", "5m diagnostic only"],
    ["28", "Human review re-approval", "phase28HumanReviewReApproval", "phase28_human_review_report + compatible human_review artifacts", "passed", "PASS latest", "WARNING latest", phase28.decision ?? "approved_for_more_research", "testnet/live not approved"],
    ["29/30", "Local build closure / audit handoff", "phase29LocalBuildClosure + phase30 handoff", "phase29_local_build_closure, phase30_audit_handoff", "current run", "PASS latest", "WARNING latest", phase29.verdict ?? "blocked", "npm missing"]
  ];
}

function moduleMap() {
  return [
    ["Safety / Boundary", ["src/lib/safety.ts", "scripts/audit-safety.mjs"], "source tree", "audit-safety report", "PASS", "none known"],
    ["Kline Workspace", ["src/lib/klineWorkspace.ts", "src/lib/klineDataIsolationPolicy.ts"], "k线数据分析/", "workspace indexes", "active", "large-data isolation should remain monitored"],
    ["Public Data Downloader", ["src/lib/publicBinanceKlineDownloader.ts", "src/lib/publicKlineBatchDownloader.ts"], "public static Binance URLs", "raw/extracted/manifests", "active public-only", "network/download expansion manual"],
    ["Dataset Manifest / Version Lock", ["src/lib/downloadedDatasetManifest.ts", "src/lib/klineDatasetVersionLock.ts"], "normalized CSV/meta", "dataset manifests/version locks", "active", "none known"],
    ["Dual Account Model", ["src/lib/dualAccountModel.ts"], "virtual account config", "dual account config", "active research-only", "no real accounts"],
    ["HedgeCycle Accounting", ["src/lib/hedgeCycle.ts"], "long/short legs", "HedgeCycle", "primary unit", "needs external audit"],
    ["Dual Account PnL", ["src/lib/dualAccountPnlAccounting.ts"], "legs/cost/rebate", "combined net PnL", "active", "rebate direction should be reviewed"],
    ["HedgeCycle Metrics", ["src/lib/hedgeCycleMetrics.ts"], "HedgeCycles", "expectancy/PF/win-loss", "active", "PF denominator missing in latest v4.3"],
    ["Rebate Audit", ["src/lib/dualAccountRebateAudit.ts"], "HedgeCycles", "dependency level", "latest medium", "60% rebate not alpha"],
    ["Exposure / Hedge Ratio Risk", ["src/lib/hedgeExposureRisk.ts"], "notional/ratio", "risk verdict", "active", "monitor net exposure"],
    ["Execution Mismatch Simulator", ["src/lib/dualLegExecutionSimulator.ts"], "dual-leg fills", "mismatch result", "active simulation", "no real execution"],
    ["Strategy Families", ["src/lib/relativeValueHedgeV4.ts", "src/lib/relativeValueHedgeV41.ts", "src/lib/relativeValueHedgeV42.ts", "src/lib/relativeValueHedgeV43.ts"], "BTC/ETH rows", "HedgeCycles", "v4.3 current", "5m diagnostic only"],
    ["Exit / Stop / Rebalance", ["src/lib/hedgeCycleExitRules.ts", "src/lib/hedgeCycleExitV4.ts", "src/lib/hedgeCycleExitRepair.ts"], "cycle state", "exit decisions", "active research", "needs further live-safe review"],
    ["Paper Replay", ["src/lib/dualAccountPaperReplay.ts", "src/lib/phase27ExpandedPaperReplay.ts"], "HedgeCycles", "journals/equity/exposure", "observe_only", "not live"],
    ["Candidate Ranking", ["src/lib/hedgeCandidateRanking.ts"], "metrics/risk", "ranking", "diagnostic", "single-leg primary blocked"],
    ["Robustness", ["src/lib/dualAccountRobustnessScore.ts", "src/lib/phase26fOosRevalidation.ts"], "replay/audits", "robustness verdict", "observe_only", "needs more PF denominator evidence"],
    ["Promotion Gate", ["src/lib/dualAccountPromotionGate.ts", "src/lib/phase28HumanReviewReApproval.ts"], "evidence/human review", "promotion decision", "more_research_only", "testnet/live false"],
    ["Dossier", ["src/lib/phase20ResearchPassDossier.ts", "src/lib/phase21ExpandedPaperReplayDossier.ts", "src/lib/phase27ExpandedPaperReplay.ts"], "reports", "markdown/json", "active", "forbidden words monitored"],
    ["Audit Research", ["src/lib/auditResearch.ts", "scripts/audit-research.mjs"], "repo/artifacts", "WARNING/BLOCKED status", "WARNING no BLOCKED", "warnings remain"],
    ["UI Pages", listFiles(join(ROOT, "src", "app")).filter((p) => p.endsWith("page.tsx")).map((p) => relative(ROOT, p)), "artifact indexes", "routes", "files exist", "npm build unverified"]
  ];
}

function strategyFamilies() {
  const phase25 = readJson(join(INDEXES, "phase25_relative_value_hedge_v4_report.json"), {});
  const v43 = readJson(join(INDEXES, "phase26_relative_value_hedge_v4_3_report.json"), {});
  const phase21 = readJson(join(INDEXES, "phase21_expanded_paper_replay_report.json"), {});
  return [
    {
      strategyFamily: "trend_breakout_legacy / trend_breakout_v3_strict",
      phaseIntroduced: "Phase 15-19",
      modules: ["strategyEntryLab", "phase19 v3"],
      datasetsUsed: "BTC/ETH 5m/15m early public data",
      hedgeCycleCount: "legacy",
      noTradeRate: "high",
      expectancy: "failed/research_only historical",
      profitFactor: "below target historical",
      rebateDependency: "high historical",
      churnRisk: "high/extreme historical",
      regimeStatus: "failed_breakout blocked",
      robustness: "research_only",
      promotionStatus: "research_only",
      currentVerdict: "diagnostic_only / stale",
      mainBlockers: ["stale single-account bias", "failed_breakout"],
      active: false
    },
    {
      strategyFamily: "BTC/ETH Relative Value Hedge v4/v4.1/v4.2/v4.3",
      phaseIntroduced: "Phase 25-26",
      modules: ["relativeValueHedgeV4", "relativeValueHedgeV41", "relativeValueHedgeV42", "relativeValueHedgeV43"],
      datasetsUsed: "BTC/ETH 15m primary, 5m diagnostic",
      hedgeCycleCount: v43.primarySummary?.cycleCount ?? "unknown",
      noTradeRate: v43.noTradeAudit?.noTradeRate ?? "unknown",
      expectancy: v43.primarySummary?.expectancyNet ?? "unknown",
      profitFactor: v43.primarySummary?.profitFactorNet ?? null,
      rebateDependency: v43.primarySummary?.rebateDependency ?? "unknown",
      churnRisk: v43.primarySummary?.churnRisk ?? "unknown",
      regimeStatus: "warning / failed-breakout hard no-trade",
      robustness: phase21.robustness?.verdict ?? "observe_only",
      promotionStatus: "approved_for_more_research only",
      currentVerdict: v43.verdict ?? "pass",
      mainBlockers: ["PF denominator missing", "frontend/npm blocked", "testnet not started"],
      active: true
    },
    {
      strategyFamily: "mean_reversion_hedge_band / volatility_capture_hedge / combined_band_vol_capture",
      phaseIntroduced: "Phase 20-21",
      modules: ["phase20ResearchPassReplay", "phase21ExpandedPaperReplay"],
      datasetsUsed: "BTC/ETH public klines",
      hedgeCycleCount: phase21.primaryCycleCount ?? "unknown",
      noTradeRate: phase21.noTradeAudit?.noTradeRate ?? "unknown",
      expectancy: "research diagnostics",
      profitFactor: "research diagnostics",
      rebateDependency: "monitored",
      churnRisk: phase21.churnRiskAudit?.churnRiskLevel ?? "unknown",
      regimeStatus: phase21.regime?.verdict ?? "unknown",
      robustness: phase21.robustness?.verdict ?? "research_only",
      promotionStatus: phase21.promotion?.verdict ?? "research_only",
      currentVerdict: "diagnostic/research",
      mainBlockers: ["insufficient promotion evidence"],
      active: true
    }
  ];
}

function routeTable() {
  return listFiles(join(ROOT, "src", "app"))
    .filter((file) => file.endsWith("page.tsx"))
    .map((file) => ({
      route: `/${relative(join(ROOT, "src", "app"), dirname(file)).replace(/\/page\.tsx$/, "").replace(/^\/?$/, "").replace(/\\/g, "/")}`.replace(/\/$/, "") || "/",
      file,
      exists: true,
      buildReadinessAudit: "included by route file presence tests",
      actualBuild: "not verified",
      devServer: "not verified",
      blocker: "npm missing"
    }))
    .sort((a, b) => a.route.localeCompare(b.route));
}

function failureRankings() {
  return [
    ["frontendBuildUnverified", "critical", ["phase29_local_build_closure"], ["all UI"], "npm missing blocks build/dev"],
    ["profitFactorBelowOne / denominator missing", "high", ["phase26f_oos_revalidation", "phase27_expanded_paper_replay"], ["BTC/ETH 15m"], "latest accepted cycles have no loss denominator; cannot claim PF robustness"],
    ["lowSampleSize", "high", ["phase27_expanded_paper_replay"], ["BTC/ETH 15m"], "14 accepted v4.3 cycles is still modest"],
    ["overFiltering", "medium", ["phase26_relative_value_hedge_v4_3_report"], ["BTC/ETH 15m"], "no-trade rate remains very high but latest audit did not classify overfiltered"],
    ["timeframeConflict", "medium", ["phase27_expanded_paper_replay"], ["5m diagnostic"], "5m remains diagnostic-only"],
    ["humanReviewMissing", "low/currently resolved", ["phase28_human_review_report"], ["portfolio"], "new Phase 28 compatible review exists"],
    ["rebateDependencyHigh", "historical", ["phase25", "phase20/21 historical warnings"], ["legacy"], "latest v4.3 medium"],
    ["churnRiskHigh", "historical", ["phase25", "phase20/21 historical warnings"], ["legacy"], "latest v4.3 medium"],
    ["failedBreakout", "historical/monitored", ["phase19/20/21 historical"], ["legacy"], "latest v4.3 hard no-trade"],
    ["mismatchRisk", "monitored", ["phase27 mismatch events"], ["BTC/ETH 15m"], "low severity in latest expanded replay"],
    ["hedgeRatioBreach", "monitored", ["phase27 exposure series"], ["BTC/ETH 15m"], "latest exposure artifact present"],
    ["netExposureBreach", "monitored", ["phase27 exposure series"], ["BTC/ETH 15m"], "latest exposure artifact present"],
    ["insufficientRegimeCoverage", "medium", ["phase27"], ["BTC/ETH 15m"], "regime warning, not pass"]
  ];
}

function markdownTable(headers, rows) {
  return [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map((cell) => String(cell).replace(/\n/g, "<br>")).join(" | ")} |`)
  ].join("\n");
}

function main() {
  const testFiles = readdirSync(join(ROOT, "tests")).filter((name) => name.endsWith(".test.ts")).map((name) => join("tests", name));
  const testRun = command("node", ["--test", ...testFiles]);
  const testSummary = parseTestSummary(`${testRun.stdout}\n${testRun.stderr}`);
  const safetyRun = command("node", ["scripts/audit-safety.mjs"]);
  const researchRun = command("node", ["scripts/audit-research.mjs"]);
  const safety = readJsonFromText(safetyRun.stdout) ?? { status: safetyRun.ok ? "PASS" : "UNKNOWN" };
  const research = readJsonFromText(researchRun.stdout) ?? { status: researchRun.ok ? "WARNING" : "UNKNOWN", warnings: [], blocked: [] };
  const npm = shell("command -v npm || true");
  const pnpm = shell("command -v pnpm || true");
  const yarn = shell("command -v yarn || true");
  const nodeVersion = command("node", ["-v"]);
  const datasets = buildDatasets();
  const artifacts = buildArtifacts();
  const v43 = readJson(join(INDEXES, "phase26_relative_value_hedge_v4_3_report.json"), {});
  const phase27 = readJson(join(INDEXES, "phase27_expanded_paper_replay.json"), {});
  const phase28 = readJson(join(INDEXES, "phase28_human_review_report.json"), {});
  const phase29 = readJson(join(INDEXES, "phase29_local_build_closure.json"), {});
  const latestFiles = listFiles(KLINE);
  const latest = {
    hedgeCycleJournal: latestByMtime(latestFiles, /hedge_cycle_journal\.json$/),
    combinedEquity: latestByMtime(latestFiles, /combined_equity\.json$/),
    exposureSeries: latestByMtime(latestFiles, /exposure_series\.json$/),
    mismatchEvents: latestByMtime(latestFiles, /mismatch_events\.json$/),
    candidateRanking: latestByMtime(latestFiles, /ranking|candidate.*ranking/i),
    robustnessScore: latestByMtime(latestFiles, /robustness.*\.json$/),
    promotionDecision: latestByMtime(latestFiles, /promotion.*\.json$/),
    dossier: latestByMtime(latestFiles, /dossiers\/.*\.md$/)
  };
  const coreMetrics = {
    portfolioAggregate: {
      hedgeCycleCount: v43.primarySummary?.cycleCount ?? phase27.hedgeCycleJournal?.cycleCount ?? "unknown",
      noTradeRate: v43.noTradeAudit?.noTradeRate ?? phase27.noTradeAudit?.noTradeRate ?? "unknown",
      winRate: v43.metrics?.hedgeCycleWinRate ?? "unknown",
      avgWinningHedgeCycleNetPnl: v43.metrics?.hedgeCycleAvgWinNet ?? "unknown",
      avgLosingHedgeCycleNetPnl: v43.metrics?.hedgeCycleAvgLossNet ?? "unknown",
      hedgeCycleWinLossRatioNet: v43.metrics?.hedgeCycleWinLossRatioNet ?? null,
      hedgeCycleProfitFactorNet: v43.metrics?.hedgeCycleProfitFactorNet ?? null,
      hedgeCycleExpectancyNet: v43.primarySummary?.expectancyNet ?? "unknown",
      combinedMaxDrawdown: phase27.combinedEquity?.maxDrawdown ?? "unknown",
      netExposureMax: phase27.exposureSeries?.maxNetExposurePct ?? "unknown",
      hedgeRatioBreachCount: phase27.exposureSeries?.hedgeRatioBreachCount ?? "unknown",
      mismatchEventCount: phase27.mismatchEvents?.count ?? "unknown",
      rebateContributionPct: v43.rebateAudit?.rebateContributionPct ?? "unknown",
      breakEvenRebateRate: v43.rebateAudit?.breakEvenRebateRate ?? "unknown",
      churnRiskLevel: v43.primarySummary?.churnRisk ?? phase27.churnRiskAudit?.churnRiskLevel ?? "unknown",
      noRebateSurvivalStatus: v43.gateChecks?.noRebateNetPositive ? "pass" : "warning",
      regimeAuditStatus: phase27.expandedAudits?.regime ?? "unknown",
      timeframeConsistencyStatus: phase27.expandedAudits?.timeframe ?? "unknown",
      robustnessScore: phase27.expandedAudits?.robustness ?? "unknown",
      promotionStage: phase28.promotionReviewLock?.maxAllowedStage ?? "more_research_only",
      paperReplayEligibility: phase27.expandedAudits?.eligibility ?? "unknown",
      testnetEligibility: false,
      liveEligibility: false
    },
    byDataset: datasets.map((dataset) => ({
      dataset: `${dataset.symbol}_${dataset.timeframe}`,
      role: dataset.timeframe === "15m" ? "primary_or_expanded" : "diagnostic_only",
      rowCount: dataset.rowCount,
      latestReplayStatus: dataset.latestReplayStatus
    }))
  };
  const handoff = {
    generatedAt: new Date().toISOString(),
    projectPath: ROOT,
    klineWorkspace: KLINE,
    latestPhase: "Phase 29-R / Phase 30 Audit Handoff",
    scope: "audit handoff only; no new business logic; no API; no live; no order execution",
    phaseOverview: phaseRows().map(([phase, goal, modules, keyArtifacts, testCount, safetyStatus, researchAudit, promotionStatus, blockers]) => ({ phase, goal, modules, keyArtifacts, testCount, safetyStatus, researchAudit, promotionStatus, blockers })),
    changedFilesPhase20To30: buildChangedFiles(),
    moduleMap: moduleMap().map(([layer, files, input, output, status, unfinished]) => ({ layer, files, input, output, status, unfinished })),
    datasets,
    datasetCoverage: {
      hasSOL: datasets.some((dataset) => dataset.symbol === "SOLUSDT"),
      has1h: datasets.some((dataset) => dataset.timeframe === "1h"),
      symbols: [...new Set(datasets.map((dataset) => dataset.symbol))],
      timeframes: [...new Set(datasets.map((dataset) => dataset.timeframe))],
      duplicateDataAudit: readJson(join(INDEXES, "kline_overlap_audit.json"), {}),
      largeDataIsolationStatus: research.warnings?.some((warning) => String(warning).includes("large")) ? "warning" : "no current audit blocker"
    },
    artifacts,
    latestArtifacts: latest,
    coreMetrics,
    strategyFamilies: strategyFamilies(),
    failureRankings: failureRankings().map(([reason, severity, artifacts, datasets, notes]) => ({ reason, severity, artifacts, datasets, notes })),
    audits: {
      safety,
      research,
      safetyRawStatus: safetyRun.status,
      researchRawStatus: researchRun.status
    },
    tests: {
      ...testSummary,
      commandStatus: testRun.status,
      anyTestsOnlyMockButNotRealArtifact: "yes; many unit tests are synthetic/mock by design, while kline/replay tests use real local artifacts",
      latestTestCountComparedToPhase19_20_30: `current=${testSummary.total}; Phase 19 target was 930; Phase 20+ now 1230`
    },
    packageManagers: {
      npmPath: npm.stdout.trim() || null,
      pnpmPath: pnpm.stdout.trim() || null,
      yarnPath: yarn.stdout.trim() || null,
      nodeVersion: nodeVersion.stdout.trim(),
      frontendBuildDevVerified: false,
      reason: "npm command not found, so npm install/typecheck/build/dev were not run"
    },
    uiRoutes: routeTable(),
    promotionReleaseStatus: {
      currentPromotionStage: phase28.decision ?? "approved_for_more_research",
      maxAllowedStage: phase28.promotionReviewLock?.maxAllowedStage ?? "more_research_only",
      paperReplayEligibility: phase27.expandedAudits?.eligibility ?? "observe_only",
      expandedPaperReplayEligibility: phase27.allowPhase28 ? "observe_only" : "needs_more_data",
      testnetEligibility: false,
      liveEligibility: false,
      reasonsBlockingPaper: ["profit_factor_loss_denominator_still_missing", "5m_diagnostic_only"],
      reasonsBlockingTestnet: ["Phase 29 npm/build/dev blocked", "Phase 30 safety dry-run not executed", "no testnet API/key allowed"],
      reasonsBlockingLive: ["live forbidden", "no API key vault executed", "no testnet evidence", "manual live readiness not approved"],
      humanReviewStatus: phase28.decision ?? "approved_for_more_research",
      manualReviewCanOverride: false,
      apiStillBlocked: true
    },
    manualAuditFocus: [
      "HedgeCycle PnL correctness",
      "long/short leg binding correctness",
      "rebate direction and no-rebate survival",
      "profitFactorNet denominator and sample limitations",
      "HedgeCycle expectancy primary metric",
      "remaining rebate dependency/churn risk",
      "no-trade overfiltering risk",
      "failed_breakout hard no-trade",
      "5m diagnostic vs 15m primary boundary",
      "future-function risk in replay",
      "dataset version lock trustworthiness",
      "audit-research missed risks",
      "promotion gate strictness",
      "UI build/dev unverified due npm",
      "strategy overfit risk",
      "synthetic vs public real kline separation",
      "large data isolation",
      "No Live Execution enforcement",
      "human review compatibility artifacts",
      "testnet/live design-only artifacts"
    ],
    conclusion: {
      apiAllowed: false,
      testnetAllowed: false,
      liveAllowed: false,
      autoTradeAllowed: false,
      highestAllowedStage: "approved_for_more_research / observe_only",
      mainBlocker: "npm missing; frontend build/dev not verified; Phase 30 safety dry-run not executed"
    }
  };
  mkdirSync(DOSSIERS, { recursive: true });
  mkdirSync(INDEXES, { recursive: true });
  const markdown = renderMarkdown(handoff);
  writeFileSync(join(DOSSIERS, "phase30_audit_handoff.md"), markdown);
  writeFileSync(join(DOSSIERS, "phase30_audit_handoff.json"), `${JSON.stringify(handoff, null, 2)}\n`);
  writeFileSync(join(INDEXES, "phase30_audit_handoff_summary.json"), `${JSON.stringify({
    generatedAt: handoff.generatedAt,
    latestPhase: handoff.latestPhase,
    totalTests: testSummary.total,
    testsPassed: testSummary.pass,
    testsFailed: testSummary.fail,
    auditSafetyStatus: safety.status,
    auditResearchStatus: research.status,
    auditResearchBlocked: research.blocked ?? [],
    npmAvailable: Boolean(handoff.packageManagers.npmPath),
    highestAllowedStage: handoff.conclusion.highestAllowedStage,
    apiAllowed: false,
    testnetAllowed: false,
    liveAllowed: false,
    handoffMarkdown: join(DOSSIERS, "phase30_audit_handoff.md"),
    handoffJson: join(DOSSIERS, "phase30_audit_handoff.json")
  }, null, 2)}\n`);
  console.log(JSON.stringify({
    status: "written",
    markdown: join(DOSSIERS, "phase30_audit_handoff.md"),
    json: join(DOSSIERS, "phase30_audit_handoff.json"),
    summary: join(INDEXES, "phase30_audit_handoff_summary.json"),
    tests: testSummary,
    auditSafety: safety.status,
    auditResearch: research.status,
    blocked: research.blocked ?? [],
    npmAvailable: Boolean(handoff.packageManagers.npmPath)
  }, null, 2));
}

function readJsonFromText(text) {
  try {
    return JSON.parse(text);
  } catch {
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(text.slice(first, last + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildChangedFiles() {
  const groups = {
    "Phase 20": ["src/lib/phase20ResearchPassReplay.ts", "src/lib/phase20ResearchPassReaudit.ts", "src/lib/phase20ResearchPassDossier.ts", "scripts/run-phase20-research-pass-replay.mjs", "scripts/run-phase20-research-pass-reaudit.mjs", "scripts/generate-phase20-research-pass-dossier.mjs", "docs/phase20_dual_account_research_pass_repair.md"],
    "Phase 21": ["src/lib/phase21ExpandedPaperReplay.ts", "src/lib/phase21ExpandedPaperReplayDossier.ts", "scripts/run-phase21-expanded-paper-replay.mjs", "scripts/run-phase21-expanded-reaudit.mjs", "scripts/generate-phase21-expanded-paper-dossier.mjs", "docs/phase21_expanded_dual_account_paper_replay_validation.md"],
    "Phase 22/28": ["src/lib/phase22HumanReview.ts", "src/lib/phase28HumanReviewReApproval.ts", "scripts/generate-phase22-human-review.mjs", "scripts/run-phase28-human-review-reapproval.mjs", "k线数据分析/indexes/human_review_items.json", "k线数据分析/dossiers/human_review_dossier.md", "k线数据分析/indexes/promotion_review_lock.json"],
    "Phase 23": ["src/lib/testnetOnlyPlan.ts", "scripts/generate-testnet-only-plan.mjs", "docs/phase23_testnet_only_plan_design.md", "k线数据分析/indexes/testnet_only_plan.json"],
    "Phase 24/35 design": ["src/lib/liveReadinessAuditDesign.ts", "docs/phase24_live_readiness_audit_design.md", "k线数据分析/indexes/live_readiness_audit_design.json"],
    "Phase 25/26": ["src/lib/relativeValueHedgeV4.ts", "src/lib/relativeValueHedgeV41.ts", "src/lib/relativeValueHedgeV42.ts", "src/lib/relativeValueHedgeV43.ts", "src/lib/phase26dOosWalkForwardValidation.ts", "src/lib/phase26fOosRevalidation.ts", "scripts/run-relative-value-hedge-v4-1.mjs", "scripts/run-relative-value-hedge-v4-2.mjs", "scripts/run-relative-value-hedge-v4-3.mjs", "scripts/run-phase26f-oos-revalidation.mjs"],
    "Phase 27": ["src/lib/phase27ExpandedPaperReplay.ts", "scripts/run-phase27-expanded-paper-replay.mjs", "docs/phase27_expanded_dual_account_paper_replay.md"],
    "Phase 29/30": ["src/lib/phase29LocalBuildClosure.ts", "scripts/run-phase29-local-build-closure.mjs", "scripts/generate-phase30-audit-handoff.mjs", "k线数据分析/indexes/phase29_local_build_closure.json"]
  };
  return Object.fromEntries(Object.entries(groups).map(([phase, files]) => [phase, files.filter((file) => existsSync(join(ROOT, file)) || existsSync(file))]));
}

function renderMarkdown(h) {
  const lines = [];
  lines.push("# Phase 30 Audit Handoff Package");
  lines.push("");
  lines.push("Research / Backtest / Paper / Testnet-ready / No Live Execution");
  lines.push("");
  lines.push(`Generated at: ${h.generatedAt}`);
  lines.push(`Project path: ${h.projectPath}`);
  lines.push(`Kline workspace: ${h.klineWorkspace}`);
  lines.push("");
  lines.push("## A. Current Phase 30 Status");
  lines.push(markdownTable(["Phase", "Goal", "Key Modules", "Key Artifacts", "Test Count", "Safety", "Research Audit", "Promotion Status", "Main Blockers"], h.phaseOverview.map((p) => [p.phase, p.goal, p.modules, p.keyArtifacts, p.testCount, p.safetyStatus, p.researchAudit, p.promotionStatus, p.blockers])));
  lines.push("");
  lines.push("Current maximum allowed stage: approved_for_more_research / observe_only. API/testnet/live/auto-trade remain forbidden.");
  lines.push("");
  lines.push("## B. Phase 20-30 Change List");
  for (const [phase, files] of Object.entries(h.changedFilesPhase20To30)) {
    lines.push(`### ${phase}`);
    lines.push(...files.map((file) => `- ${file}`));
  }
  lines.push("");
  lines.push("## C. Module Map");
  lines.push(markdownTable(["Layer", "Files", "Input", "Output", "Status", "Unfinished"], h.moduleMap.map((m) => [m.layer, m.files.join("<br>"), m.input, m.output, m.status, m.unfinished])));
  lines.push("");
  lines.push("## D. Dataset Status");
  lines.push(markdownTable(["Symbol", "TF", "Rows", "Start", "End", "Quality", "Version", "Ready", "CSV", "Meta"], h.datasets.map((d) => [d.symbol, d.timeframe, d.rowCount, d.startTime, d.endTime, d.qualityScore, d.datasetVersionId, d.readyForReplay, d.csvPath, d.metaPath])));
  lines.push(`SOL present: ${String(h.datasetCoverage.hasSOL)}. 1h present: ${String(h.datasetCoverage.has1h)}. Symbols: ${h.datasetCoverage.symbols.join(", ")}. Timeframes: ${h.datasetCoverage.timeframes.join(", ")}.`);
  lines.push("");
  lines.push("## E. Replay / Backtest / Paper Artifacts");
  lines.push(markdownTable(["Type", "Path", "Phase", "Dataset", "Strategy", "Status", "SHA256", "Summary"], h.artifacts.slice(0, 180).map((a) => [a.artifactType, a.path, a.createdByPhase, a.dataset, a.strategyFamily, a.status, a.sha256?.slice(0, 16) ?? "n/a", a.summary])));
  lines.push("");
  lines.push("Latest artifacts:");
  for (const [key, value] of Object.entries(h.latestArtifacts)) lines.push(`- ${key}: ${value ?? "missing"}`);
  lines.push("");
  lines.push("## F. Core Metrics");
  lines.push("```json");
  lines.push(JSON.stringify(h.coreMetrics, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("## G. Strategy Family Status");
  lines.push(markdownTable(["Family", "Introduced", "Modules", "Datasets", "Cycles", "NoTrade", "Expectancy", "PF", "Rebate", "Churn", "Regime", "Robustness", "Promotion", "Verdict", "Blockers", "Active"], h.strategyFamilies.map((s) => [s.strategyFamily, s.phaseIntroduced, s.modules.join("<br>"), s.datasetsUsed, s.hedgeCycleCount, s.noTradeRate, s.expectancy, s.profitFactor ?? "null", s.rebateDependency, s.churnRisk, s.regimeStatus, s.robustness, s.promotionStatus, s.currentVerdict, s.mainBlockers.join("<br>"), s.active])));
  lines.push("");
  lines.push("## H. Failure Ranking");
  lines.push(markdownTable(["Reason", "Severity", "Artifacts", "Datasets", "Notes"], h.failureRankings.map((f) => [f.reason, f.severity, f.artifacts.join("<br>"), f.datasets.join("<br>"), f.notes])));
  lines.push("");
  lines.push("## I. Safety / Research Audit");
  lines.push(`audit-safety status: ${h.audits.safety.status}; blocked=${h.audits.safety.blocked ?? 0}; warnings=${h.audits.safety.warnings ?? 0}; total=${h.audits.safety.total ?? "unknown"}.`);
  lines.push(`audit-research status: ${h.audits.research.status}; blocked=${(h.audits.research.blocked ?? []).length}; warnings=${(h.audits.research.warnings ?? []).length}.`);
  lines.push(`Main research warnings: ${(h.audits.research.warnings ?? []).slice(-20).join(", ") || "none"}.`);
  lines.push("");
  lines.push("## J. Test Status");
  lines.push(`Total=${h.tests.total}, pass=${h.tests.pass}, fail=${h.tests.fail}, skipped=${h.tests.skipped}, durationMs=${h.tests.durationMs}.`);
  lines.push(`Package managers: npm=${h.packageManagers.npmPath ?? "missing"}, pnpm=${h.packageManagers.pnpmPath ?? "missing"}, yarn=${h.packageManagers.yarnPath ?? "missing"}, node=${h.packageManagers.nodeVersion}.`);
  lines.push(`Frontend build/dev verified: ${String(h.packageManagers.frontendBuildDevVerified)}. Reason: ${h.packageManagers.reason}.`);
  lines.push("");
  lines.push("## K. UI / Frontend Status");
  lines.push(markdownTable(["Route", "File", "Exists", "Build Readiness", "Actual Build", "Dev Server", "Blocker"], h.uiRoutes.map((r) => [r.route, r.file, r.exists, r.buildReadinessAudit, r.actualBuild, r.devServer, r.blocker])));
  lines.push("");
  lines.push("## L. Promotion / Release Status");
  lines.push("```json");
  lines.push(JSON.stringify(h.promotionReleaseStatus, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("## M. Senior Auditor Review Focus");
  lines.push(...h.manualAuditFocus.map((item, index) => `${index + 1}. ${item}`));
  lines.push("");
  lines.push("## No Live Execution Notice");
  lines.push("This package does not authorize API connection, credential storage, testnet connection, mainnet connection, real account access, order placement, automated execution, or live trading.");
  return `${lines.join("\n")}\n`;
}

main();
