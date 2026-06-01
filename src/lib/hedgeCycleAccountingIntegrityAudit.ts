import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { HedgeCycle, HedgeLeg } from "./hedgeCycle.ts";

export interface HedgeCycleAccountingIssue {
  cycleId: string;
  severity: "warning" | "blocked";
  reason: string;
  expected?: number;
  actual?: number;
}

export interface HedgeCycleAccountingIntegrityAudit {
  generatedAt: string;
  cycleCount: number;
  auditedCycleCount: number;
  issueCount: number;
  blockedIssueCount: number;
  warningIssueCount: number;
  issues: HedgeCycleAccountingIssue[];
  formulaVersion: "dual_account_hedge_cycle_v1";
  verdict: "pass" | "warning" | "blocked";
  noLiveExecution: true;
}

const EPSILON = 1e-8;

function nearlyEqual(left: number, right: number): boolean {
  return Math.abs(left - right) <= EPSILON;
}

function expectedGross(leg: HedgeLeg): number {
  return leg.side === "long"
    ? (leg.exitPrice - leg.entryPrice) * leg.quantity
    : (leg.entryPrice - leg.exitPrice) * leg.quantity;
}

function expectedNet(leg: HedgeLeg): number {
  return expectedGross(leg) - leg.feePaid + leg.rebateReceived - leg.slippageCost - leg.fundingCost;
}

function issue(cycleId: string, reason: string, severity: "warning" | "blocked", expected?: number, actual?: number): HedgeCycleAccountingIssue {
  return {
    cycleId,
    reason,
    severity,
    ...(expected === undefined ? {} : { expected }),
    ...(actual === undefined ? {} : { actual })
  };
}

export function auditHedgeCycleAccountingIntegrity(cycles: HedgeCycle[]): HedgeCycleAccountingIntegrityAudit {
  const issues: HedgeCycleAccountingIssue[] = [];
  for (const cycle of cycles) {
    if (!cycle.longLeg) issues.push(issue(cycle.cycleId, "long_leg_missing", "blocked"));
    if (!cycle.shortLeg) issues.push(issue(cycle.cycleId, "short_leg_missing", "blocked"));
    const legs = [cycle.longLeg, cycle.shortLeg].filter(Boolean) as HedgeLeg[];
    for (const leg of legs) {
      if (leg.quantity <= 0) issues.push(issue(cycle.cycleId, `${leg.side}_leg_quantity_invalid`, "blocked"));
      const gross = expectedGross(leg);
      const net = expectedNet(leg);
      if (!nearlyEqual(gross, leg.grossPnl)) issues.push(issue(cycle.cycleId, `${leg.side}_leg_gross_pnl_mismatch`, "blocked", gross, leg.grossPnl));
      if (!nearlyEqual(net, leg.netPnl)) issues.push(issue(cycle.cycleId, `${leg.side}_leg_net_pnl_mismatch`, "blocked", net, leg.netPnl));
    }
    const totalFee = legs.reduce((sum, leg) => sum + leg.feePaid, 0);
    const totalRebate = legs.reduce((sum, leg) => sum + leg.rebateReceived, 0);
    const totalSlippage = legs.reduce((sum, leg) => sum + leg.slippageCost, 0);
    const totalFunding = legs.reduce((sum, leg) => sum + leg.fundingCost, 0);
    const gross = legs.reduce((sum, leg) => sum + leg.grossPnl, 0);
    const netWithoutRebate = gross - totalFee - totalSlippage - totalFunding - cycle.executionMismatchCost;
    const netWithRebate = netWithoutRebate + totalRebate;
    const net = legs.reduce((sum, leg) => sum + leg.netPnl, 0) - cycle.executionMismatchCost;
    if (!nearlyEqual(totalFee, cycle.totalFee)) issues.push(issue(cycle.cycleId, "cycle_total_fee_mismatch", "blocked", totalFee, cycle.totalFee));
    if (!nearlyEqual(totalRebate, cycle.totalRebate)) issues.push(issue(cycle.cycleId, "cycle_total_rebate_mismatch", "blocked", totalRebate, cycle.totalRebate));
    if (!nearlyEqual(totalSlippage, cycle.totalSlippage)) issues.push(issue(cycle.cycleId, "cycle_total_slippage_mismatch", "blocked", totalSlippage, cycle.totalSlippage));
    if (!nearlyEqual(totalFunding, cycle.totalFunding)) issues.push(issue(cycle.cycleId, "cycle_total_funding_mismatch", "blocked", totalFunding, cycle.totalFunding));
    if (!nearlyEqual(gross, cycle.hedgeCycleGrossPnl)) issues.push(issue(cycle.cycleId, "cycle_gross_pnl_mismatch", "blocked", gross, cycle.hedgeCycleGrossPnl));
    if (!nearlyEqual(net, cycle.hedgeCycleNetPnl)) issues.push(issue(cycle.cycleId, "cycle_net_pnl_mismatch", "blocked", net, cycle.hedgeCycleNetPnl));
    if (!nearlyEqual(netWithoutRebate, cycle.hedgeCycleNetWithoutRebate)) issues.push(issue(cycle.cycleId, "cycle_net_without_rebate_mismatch", "blocked", netWithoutRebate, cycle.hedgeCycleNetWithoutRebate));
    if (!nearlyEqual(netWithRebate, cycle.hedgeCycleNetWithRebate)) issues.push(issue(cycle.cycleId, "cycle_net_with_rebate_mismatch", "blocked", netWithRebate, cycle.hedgeCycleNetWithRebate));
    if (cycle.longLeg && cycle.shortLeg && cycle.cycleStatus !== "closed") issues.push(issue(cycle.cycleId, "paired_cycle_not_closed", "warning"));
    if (!cycle.strategyVersionId || !cycle.hedgeIntentId) issues.push(issue(cycle.cycleId, "missing_strategy_or_intent_id", "warning"));
  }
  const blockedIssueCount = issues.filter((item) => item.severity === "blocked").length;
  const warningIssueCount = issues.filter((item) => item.severity === "warning").length;
  return {
    generatedAt: new Date().toISOString(),
    cycleCount: cycles.length,
    auditedCycleCount: cycles.length,
    issueCount: issues.length,
    blockedIssueCount,
    warningIssueCount,
    issues,
    formulaVersion: "dual_account_hedge_cycle_v1",
    verdict: blockedIssueCount > 0 ? "blocked" : warningIssueCount > 0 ? "warning" : "pass",
    noLiveExecution: true
  };
}

export function loadAccountingCycles(path: string): HedgeCycle[] {
  if (!existsSync(path)) return [];
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (Array.isArray(parsed)) return parsed as HedgeCycle[];
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { acceptedPrimaryCycles?: unknown[] }).acceptedPrimaryCycles)) {
    return (parsed as { acceptedPrimaryCycles: HedgeCycle[] }).acceptedPrimaryCycles;
  }
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { hedgeCycleJournal?: unknown[] }).hedgeCycleJournal)) {
    return (parsed as { hedgeCycleJournal: HedgeCycle[] }).hedgeCycleJournal;
  }
  return [];
}

export function writeHedgeCycleAccountingIntegrityAudit(report: HedgeCycleAccountingIntegrityAudit, outputPath = "k线数据分析/indexes/hedge_cycle_accounting_integrity_audit.json"): HedgeCycleAccountingIntegrityAudit {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
