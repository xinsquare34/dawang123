import { MetricCard } from "../../components/cards/MetricCard.tsx";
import { DataTable } from "../../components/tables/DataTable.tsx";
import { createDefaultDualAccountConfig, validateDualAccountConfig } from "../../lib/dualAccountModel.ts";
import { buildDualAccountReplayIndex } from "../../lib/dualAccountReplayIndex.ts";
import { existsSync, readFileSync } from "node:fs";

export default function DualAccountPage() {
  const config = createDefaultDualAccountConfig();
  const validation = validateDualAccountConfig(config);
  const replayIndex = buildDualAccountReplayIndex("k线数据分析/dual_account_replays");
  const robustness = existsSync("k线数据分析/indexes/dual_account_robustness_score.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/dual_account_robustness_score.json", "utf8")) as { verdict?: string; totalScore?: number }
    : null;
  const repairedRobustness = existsSync("k线数据分析/indexes/repaired_dual_account_robustness_score.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/repaired_dual_account_robustness_score.json", "utf8")) as { verdict?: string; totalScore?: number }
    : null;
  const v3Robustness = existsSync("k线数据分析/indexes/v3_dual_account_robustness_score.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/v3_dual_account_robustness_score.json", "utf8")) as { verdict?: string; totalScore?: number }
    : null;
  const v3Promotion = existsSync("k线数据分析/indexes/v3_dual_account_promotion.json")
    ? JSON.parse(readFileSync("k线数据分析/indexes/v3_dual_account_promotion.json", "utf8")) as { verdict?: string }
    : null;
  return (
    <>
      <div className="page-title">
        <div>
          <h2>Dual Account Hedge</h2>
          <p>Research / Backtest / Paper / Testnet-ready / No Live Execution</p>
        </div>
        <span className={`badge ${validation.verdict === "pass" ? "good" : "bad"}`}>{validation.verdict}</span>
      </div>
      <div className="grid cols-4">
        <MetricCard label="Account A" value={config.accountA.role} sub={config.accountA.allowedSide} />
        <MetricCard label="Account B" value={config.accountB.role} sub={config.accountB.allowedSide} />
        <MetricCard label="Mode" value={config.mode} sub="virtual accounts only" />
        <MetricCard label="Live Execution" value="false" sub="blocked by MVP boundary" />
        <MetricCard label="Replay Count" value={replayIndex.replayCount} sub="dual-account batch replay" />
        <MetricCard label="Robustness" value={robustness?.verdict ?? "not_run"} sub={robustness?.totalScore ?? "awaiting replay"} />
        <MetricCard label="Repaired Robustness" value={repairedRobustness?.verdict ?? "not_run"} sub={repairedRobustness?.totalScore ?? "awaiting repair replay"} />
        <MetricCard label="V3 Robustness" value={v3Robustness?.verdict ?? "not_run"} sub={v3Robustness?.totalScore ?? "low-frequency selector"} />
        <MetricCard label="V3 Promotion" value={v3Promotion?.verdict ?? "not_run"} sub="HedgeCycle primary only" />
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <DataTable
          headers={["Account", "Role", "Allowed Side", "Max Virtual Notional", "Max Virtual Loss"]}
          rows={[
            [config.accountA.label, config.accountA.role, config.accountA.allowedSide, config.accountA.maxVirtualNotional, config.accountA.maxVirtualLoss],
            [config.accountB.label, config.accountB.role, config.accountB.allowedSide, config.accountB.maxVirtualNotional, config.accountB.maxVirtualLoss]
          ]}
        />
      </section>
    </>
  );
}
