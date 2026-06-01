import { existsSync, readFileSync } from "node:fs";

export interface StrategyLabDossierReview {
  dossierPath: string;
  jsonPath: string;
  containsRequiredSections: boolean;
  containsNoLiveExecutionNotice: boolean;
  containsRebateScenarioWarning: boolean;
  containsFrontendBuildStatus: boolean;
  containsRealDataGateStatus: boolean;
  containsCandidatePromotionAudit: boolean;
  forbiddenWordsFound: string[];
  verdict: "pass" | "warning" | "blocked";
}

const REQUIRED_SECTIONS = [
  "Safety Boundary",
  "Local Build Gate",
  "Real Data Gate",
  "Dataset Manifest",
  "Entry Lab",
  "Exit Lab",
  "Stoploss Matrix",
  "Takeprofit Matrix",
  "Trailing Stop Matrix",
  "Time Stop Matrix",
  "Position Sizing Lab",
  "Fee/Rebate Scenario Matrix",
  "Fake Breakout Filter Lab",
  "Candidate Ranking",
  "Paper Replay",
  "Signal Registry Bridge",
  "Failure Memory Bridge",
  "Promotion Decision"
] as const;

const FORBIDDEN_WORDS = ["BUY", "SELL", "GO LIVE", "AUTO TRADE", "GUARANTEED PROFIT", "REAL EXECUTION READY"] as const;

export function reviewStrategyLabDossier(input: { dossierPath: string; jsonPath: string }): StrategyLabDossierReview {
  const markdown = existsSync(input.dossierPath) ? readFileSync(input.dossierPath, "utf8") : "";
  const json = existsSync(input.jsonPath) ? readFileSync(input.jsonPath, "utf8") : "";
  const containsRequiredSections = REQUIRED_SECTIONS.every((section) => markdown.includes(section));
  const containsNoLiveExecutionNotice = /No Live Execution/i.test(markdown);
  const containsRebateScenarioWarning = /60 percent rebate is a cost scenario, not alpha/i.test(markdown);
  const containsFrontendBuildStatus = /Local Build Gate/i.test(markdown) || /localBuildGate/i.test(json);
  const containsRealDataGateStatus = /Real Data Gate/i.test(markdown) || /realDataGate/i.test(json);
  const containsCandidatePromotionAudit = /Promotion Decision/i.test(markdown) || /candidatePromotionAudit/i.test(json);
  const forbiddenWordsFound = FORBIDDEN_WORDS.filter((word) => new RegExp(`\\b${word}\\b`, "i").test(markdown));
  const warnings = [
    ...(!existsSync(input.dossierPath) ? ["dossier_markdown_missing"] : []),
    ...(!existsSync(input.jsonPath) ? ["dossier_json_missing"] : []),
    ...(!containsRequiredSections ? ["required_sections_missing"] : []),
    ...(!containsNoLiveExecutionNotice ? ["no_live_notice_missing"] : []),
    ...(!containsRebateScenarioWarning ? ["rebate_warning_missing"] : []),
    ...(!containsFrontendBuildStatus ? ["frontend_build_status_missing"] : []),
    ...(!containsRealDataGateStatus ? ["real_data_gate_status_missing"] : []),
    ...(!containsCandidatePromotionAudit ? ["candidate_promotion_audit_missing"] : [])
  ];
  return {
    dossierPath: input.dossierPath,
    jsonPath: input.jsonPath,
    containsRequiredSections,
    containsNoLiveExecutionNotice,
    containsRebateScenarioWarning,
    containsFrontendBuildStatus,
    containsRealDataGateStatus,
    containsCandidatePromotionAudit,
    forbiddenWordsFound,
    verdict: forbiddenWordsFound.length > 0 ? "blocked" : warnings.length > 0 ? "warning" : "pass"
  };
}
