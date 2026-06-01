import Link from "next/link";
import type { ReactNode } from "react";
import { ResearchBoundaryNotice } from "../safety/ResearchBoundaryNotice.tsx";

const links = [
  ["/", "Dashboard"],
  ["/data", "Data Import"],
  ["/strategy", "Strategy Lab"],
  ["/strategy-lab", "Entry Lab"],
  ["/exit-lab", "Exit Lab"],
  ["/sizing-lab", "Sizing Lab"],
  ["/rebate-matrix", "Rebate Matrix"],
  ["/fake-breakout", "Fake Breakout"],
  ["/candidate-ranking", "Candidate Ranking"],
  ["/paper-replay", "Paper Replay Clock"],
  ["/backtest", "Backtest Report"],
  ["/hedge", "Hedge Book"],
  ["/scan", "Parameter Scan"],
  ["/permutation", "Permutation Test"],
  ["/replay", "Paper Replay"],
  ["/risk", "Risk Panel"],
  ["/regime", "Regime Labels"],
  ["/research", "Research Registry"],
  ["/datasets", "Dataset Manifests"],
  ["/artifacts", "Artifacts"],
  ["/runs", "Runs"],
  ["/exports", "Exports"],
  ["/local-validation", "Local Validation"],
  ["/strategy-lab-runbook", "Strategy Lab Runbook"],
  ["/data-prep", "Data Prep"],
  ["/kline-analysis", "K线数据分析"],
  ["/public-data", "Public Data"],
  ["/user-offline", "User Offline Data"],
  ["/user-offline-catalog", "Offline Catalog"],
  ["/batch-trials", "Batch Trials"],
  ["/stability", "Stability Audits"],
  ["/portfolio-dossier", "Portfolio Dossier"],
  ["/features", "Feature Store"],
  ["/signals", "Signal Registry"],
  ["/execution-sim", "Execution Sim"],
  ["/decay", "Decay Monitor"],
  ["/failure-memory", "Failure Memory"],
  ["/research-notes", "Research Notes"],
  ["/human-review", "Human Review"],
  ["/portfolio-lab", "Portfolio Lab"],
  ["/risk-budget", "Risk Budget"],
  ["/real-trials", "Real Offline Trials"],
  ["/tca", "TCA"],
  ["/promotion", "Promotion Gate"],
  ["/safety", "Safety Boundary"],
  ["/live-plan", "Manual Live Test Plan"]
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>Hermes Short-Term Hedge Quant System</h1>
          <p>Hermes 短线双向对冲量化系统</p>
        </div>
        <nav className="nav">
          {links.map(([href, label]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="content">
        <ResearchBoundaryNotice />
        {children}
      </main>
    </div>
  );
}
