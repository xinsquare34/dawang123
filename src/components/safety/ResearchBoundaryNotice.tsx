import { validateSafetyBoundary } from "../../lib/safety.ts";

export const RESEARCH_BOUNDARY_COPY =
  "本系统仅用于研究、回测、paper、dry-run、testnet-ready 和人工复核候选，不连接真实交易所，不提交真实订单，不构成投资建议。";

export function ResearchBoundaryNotice() {
  const safety = validateSafetyBoundary();
  return (
    <section className={`card ${safety.blocked ? "danger-panel" : ""}`} style={{ marginBottom: 16 }}>
      <div className="status-row">
        <span>{RESEARCH_BOUNDARY_COPY}</span>
        <span className={`badge ${safety.blocked ? "bad" : "good"}`}>{safety.status}</span>
      </div>
      <div className="metric-sub">Modes: Research / Backtest / Paper / Dry-run / Testnet-ready / Manual Review Candidate</div>
    </section>
  );
}
