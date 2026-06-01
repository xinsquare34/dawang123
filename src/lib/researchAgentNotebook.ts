import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface ResearchNote {
  noteId: string;
  createdAt: string;
  author: "system" | "codex" | "human" | "research_agent";
  linkedExperimentIds: string[];
  linkedDatasetIds: string[];
  linkedStrategyVersions: string[];
  linkedArtifacts: string[];
  noteType: "dossier_summary" | "failure_analysis" | "next_experiment_plan" | "contradiction_report" | "data_gap_report" | "risk_review";
  content: string;
  riskFlags: string[];
  actionItems: string[];
  forbiddenExecutionInstructionPresent: boolean;
}

interface ResearchNoteStore {
  notes: ResearchNote[];
}

const FORBIDDEN_RESEARCH_NOTE_TERMS = ["createOrder", "placeOrder", "submitOrder", "GO LIVE", "AUTO TRADE", "BUY", "SELL"] as const;

function readStore(path = "data/research/research_notes.json"): ResearchNoteStore {
  if (!existsSync(path)) return { notes: [] };
  return JSON.parse(readFileSync(path, "utf8")) as ResearchNoteStore;
}

function writeStore(store: ResearchNoteStore, path = "data/research/research_notes.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function validateNoExecutionInstructions(content: string): { valid: boolean; forbiddenTerms: string[] } {
  const forbiddenTerms = FORBIDDEN_RESEARCH_NOTE_TERMS.filter((term) => content.includes(term));
  return { valid: forbiddenTerms.length === 0, forbiddenTerms };
}

export function createResearchNote(input: Omit<ResearchNote, "noteId" | "createdAt" | "forbiddenExecutionInstructionPresent"> & { noteId?: string | undefined; path?: string | undefined }): ResearchNote {
  const validation = validateNoExecutionInstructions(input.content);
  if (!validation.valid) throw new Error(`research_note_forbidden_execution_instruction:${validation.forbiddenTerms.join(",")}`);
  const note: ResearchNote = {
    ...input,
    noteId: input.noteId ?? `note_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    forbiddenExecutionInstructionPresent: false
  };
  const store = readStore(input.path);
  store.notes.push(note);
  writeStore(store, input.path);
  return note;
}

export function summarizeDossierToNote(input: { dossierId: string; summary: string; path?: string }): ResearchNote {
  return createResearchNote({
    author: "research_agent",
    linkedExperimentIds: [],
    linkedDatasetIds: [],
    linkedStrategyVersions: [],
    linkedArtifacts: [input.dossierId],
    noteType: "dossier_summary",
    content: `Research-only dossier summary: ${input.summary}`,
    riskFlags: [],
    actionItems: ["review offline evidence", "collect more validation data"],
    path: input.path
  });
}

export function createFailureAnalysisNote(input: { failureId: string; analysis: string; path?: string }): ResearchNote {
  return createResearchNote({
    author: "research_agent",
    linkedExperimentIds: [],
    linkedDatasetIds: [],
    linkedStrategyVersions: [],
    linkedArtifacts: [input.failureId],
    noteType: "failure_analysis",
    content: input.analysis,
    riskFlags: ["failure_memory_review_required"],
    actionItems: ["update blocked regime hypothesis", "rerun offline validation"],
    path: input.path
  });
}

export function createNextExperimentPlan(input: { strategyVersionId: string; plan: string; path?: string }): ResearchNote {
  return createResearchNote({
    author: "research_agent",
    linkedExperimentIds: [],
    linkedDatasetIds: [],
    linkedStrategyVersions: [input.strategyVersionId],
    linkedArtifacts: [],
    noteType: "next_experiment_plan",
    content: input.plan,
    riskFlags: [],
    actionItems: ["prepare offline dataset", "run walk-forward", "run execution simulation"],
    path: input.path
  });
}

export function detectContradictionsAcrossReports(reports: Array<{ id: string; verdict: string }>): ResearchNote | null {
  const verdicts = new Set(reports.map((report) => report.verdict));
  if (verdicts.size <= 1) return null;
  return {
    noteId: `note_contradiction_${Date.now()}`,
    createdAt: new Date().toISOString(),
    author: "system",
    linkedExperimentIds: [],
    linkedDatasetIds: [],
    linkedStrategyVersions: [],
    linkedArtifacts: reports.map((report) => report.id),
    noteType: "contradiction_report",
    content: `Contradictory research verdicts detected: ${[...verdicts].join(",")}`,
    riskFlags: ["contradictory_reports"],
    actionItems: ["manual review required"],
    forbiddenExecutionInstructionPresent: false
  };
}

export function listResearchNotes(path?: string): ResearchNote[] {
  return readStore(path).notes;
}
