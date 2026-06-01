export type BuildTroubleCategory =
  | "npm_missing"
  | "install_failure"
  | "typecheck_failure"
  | "next_build_failure"
  | "app_router_error"
  | "missing_module"
  | "css_tailwind_error"
  | "node_version_mismatch"
  | "unknown";

export interface BuildTroubleCase {
  caseId: string;
  category: BuildTroubleCategory;
  symptom: string;
  likelyCauses: string[];
  requiredUserOutput: string[];
  safeNextActions: string[];
  forbiddenActions: string[];
}

const COMMON_FORBIDDEN_ACTIONS = [
  "do not auto-upgrade Next or React without review",
  "do not delete dependency directories as a default action",
  "do not weaken TypeScript settings to hide errors",
  "do not claim build success until the command output proves it"
];

function makeCase(category: BuildTroubleCategory, symptom: string, likelyCauses: string[], requiredUserOutput: string[], safeNextActions: string[]): BuildTroubleCase {
  return {
    caseId: `build_${category}`,
    category,
    symptom,
    likelyCauses,
    requiredUserOutput,
    safeNextActions,
    forbiddenActions: COMMON_FORBIDDEN_ACTIONS
  };
}

export function classifyBuildError(rawErrorText: string): BuildTroubleCase {
  const text = rawErrorText.toLowerCase();
  if (text.includes("command not found: npm") || text.includes("npm: command not found")) {
    return makeCase("npm_missing", "npm is not available on PATH", ["Node distribution may be incomplete", "PATH may not include npm"], ["node -v", "npm -v", "which node", "which npm"], ["install standard Node.js LTS or use nvm", "rerun npm -v before build"]);
  }
  if (text.includes("eresolve") || text.includes("dependency") || text.includes("npm err!")) {
    return makeCase("install_failure", "npm install failed", ["dependency resolution conflict", "lockfile mismatch", "network or registry problem"], ["full npm install output", "package.json", "Node and npm versions"], ["capture complete install log", "avoid dependency upgrades until reviewed"]);
  }
  if (text.includes("tsc") || text.includes("type error") || text.includes("typescript") || text.includes("ts")) {
    return makeCase("typecheck_failure", "TypeScript check failed", ["invalid import", "type mismatch", "missing declarations"], ["full npm run typecheck output", "first TypeScript error line"], ["fix typed boundary explicitly", "rerun npm run typecheck"]);
  }
  if (text.includes("app router") || text.includes("server component") || text.includes("client component")) {
    return makeCase("app_router_error", "Next.js App Router boundary error", ["client/server component mismatch", "unsupported server import in client component"], ["full build output", "affected route path"], ["identify route import chain", "keep UI data reads in server components"]);
  }
  if (text.includes("module not found") || text.includes("cannot find module")) {
    return makeCase("missing_module", "Module resolution failed", ["missing dependency", "bad relative import", "case-sensitive path mismatch"], ["full missing module line", "importing file path"], ["check import target exists", "confirm dependency is declared"]);
  }
  if (text.includes("tailwind") || text.includes("postcss") || text.includes("css")) {
    return makeCase("css_tailwind_error", "CSS or Tailwind build failed", ["missing config", "invalid CSS syntax", "PostCSS configuration mismatch"], ["full CSS build output", "affected stylesheet"], ["inspect CSS syntax", "verify Tailwind config only if dependency is present"]);
  }
  if (text.includes("unsupported engine") || text.includes("node version") || text.includes("engines")) {
    return makeCase("node_version_mismatch", "Node version does not match package requirements", ["local Node version incompatible", "npm engine enforcement"], ["node -v", "npm -v", "full engine error"], ["use Node.js LTS version compatible with project"]);
  }
  if (text.includes("next build") || text.includes("build failed")) {
    return makeCase("next_build_failure", "Next.js build failed", ["route compile failure", "module import error", "server/client boundary issue"], ["full npm run build output", "first error stack"], ["triage first compile error", "rerun typecheck before build"]);
  }
  return makeCase("unknown", "Build error is not classified", ["error signature is unfamiliar"], ["full raw command output", "Node/npm versions", "command that failed"], ["preserve full log", "classify after exact error is available"]);
}

export function buildTroubleshootingChecklist(): BuildTroubleCase[] {
  return [
    classifyBuildError("command not found: npm"),
    classifyBuildError("npm ERR! ERESOLVE"),
    classifyBuildError("TypeScript type error"),
    classifyBuildError("Next.js App Router server component error"),
    classifyBuildError("Module not found"),
    classifyBuildError("Tailwind CSS error"),
    classifyBuildError("unsupported engine node version")
  ];
}

export function formatBuildTriageReport(buildCase: BuildTroubleCase): string {
  return [
    `# Local Build Triage: ${buildCase.category}`,
    "",
    `Symptom: ${buildCase.symptom}`,
    "",
    "## Likely Causes",
    ...buildCase.likelyCauses.map((item) => `- ${item}`),
    "",
    "## Required User Output",
    ...buildCase.requiredUserOutput.map((item) => `- ${item}`),
    "",
    "## Safe Next Actions",
    ...buildCase.safeNextActions.map((item) => `- ${item}`),
    "",
    "## Forbidden Actions",
    ...buildCase.forbiddenActions.map((item) => `- ${item}`)
  ].join("\n");
}
