import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createAccountedHedgeCycle } from "../src/lib/dualAccountPnlAccounting.ts";
import { buildPhase32ExpandedOosPrimaryReplayReport, writePhase32ExpandedOosPrimaryReplayArtifacts } from "../src/lib/phase32ExpandedOosPrimaryReplay.ts";

function csv(months: string[]): string {
  const rows = ["timestamp,open,high,low,close,volume"];
  for (const month of months) {
    const timestamp = Date.parse(`${month}-01T00:00:00.000Z`) * 1000;
    rows.push(`${timestamp},1,1,1,1,1`);
  }
  return `${rows.join("\n")}\n`;
}

function cycle(id: string, month: string, net: "win" | "loss") {
  const entry = Date.parse(`${month}-02T00:00:00.000Z`) * 1000;
  const base = createAccountedHedgeCycle({
    symbol: "BTCUSDT/ETHUSDT",
    timeframe: "15m",
    strategyVersionId: "v",
    hedgeIntentId: `h_${id}`,
    long: { entryTime: entry, exitTime: entry + 900_000_000, entryPrice: 100, exitPrice: net === "win" ? 102 : 99, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 },
    short: { entryTime: entry, exitTime: entry + 900_000_000, entryPrice: 100, exitPrice: net === "win" ? 99 : 101, quantity: 1, feePaid: 0, rebateReceived: 0, slippageCost: 0, fundingCost: 0 }
  });
  return { ...base, cycleId: id };
}

test("phase32 reports expanded months and real denominator", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase32-"));
  const btc = join(dir, "btc.csv");
  const eth = join(dir, "eth.csv");
  const journal = join(dir, "journal.json");
  writeFileSync(btc, csv(["2026-01", "2026-02"]));
  writeFileSync(eth, csv(["2026-01", "2026-02"]));
  writeFileSync(journal, JSON.stringify([cycle("w", "2026-01", "win"), cycle("l", "2026-02", "loss")]));
  const report = buildPhase32ExpandedOosPrimaryReplayReport({ sourceJournalPath: journal, btc15mCsvPath: btc, eth15mCsvPath: eth });
  assert.deepEqual(report.expandedMonths, ["2026-01", "2026-02"]);
  assert.equal(report.profitFactorIntegrity.denominatorObserved, true);
  assert.equal(report.losingCycleCount, 1);
});

test("phase32 keeps research only when denominator is missing", () => {
  const report = buildPhase32ExpandedOosPrimaryReplayReport({ sourceJournalPath: "missing.json", btc15mCsvPath: "missing_btc.csv", eth15mCsvPath: "missing_eth.csv" });
  assert.equal(report.verdict, "research_only");
  assert.ok(report.warnings.includes("real_profit_factor_loss_denominator_missing"));
  assert.equal(report.noLiveExecution, true);
});

test("phase32 writer saves report and dossier", () => {
  const dir = mkdtempSync(join(tmpdir(), "phase32-write-"));
  const reportPath = join(dir, "report.json");
  const dossierPath = join(dir, "dossier.md");
  const jsonDossierPath = join(dir, "dossier.json");
  const report = buildPhase32ExpandedOosPrimaryReplayReport({ sourceJournalPath: "missing.json", btc15mCsvPath: "missing_btc.csv", eth15mCsvPath: "missing_eth.csv" });
  writePhase32ExpandedOosPrimaryReplayArtifacts(report, { reportPath, dossierPath, jsonDossierPath });
  assert.equal(JSON.parse(readFileSync(reportPath, "utf8")).phase, "32");
  assert.match(readFileSync(dossierPath, "utf8"), /No Live Execution/);
});
