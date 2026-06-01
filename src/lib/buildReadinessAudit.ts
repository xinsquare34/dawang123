import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export interface RouteReadiness {
  route: string;
  path: string;
  exists: boolean;
}

export interface BuildReadinessReport {
  packageJsonExists: boolean;
  requiredScripts: string[];
  missingScripts: string[];
  tsconfigExists: boolean;
  appRoutes: RouteReadiness[];
  missingRoutes: string[];
  componentImportsKnown: boolean;
  docsExist: boolean;
  readinessVerdict: "pass" | "warning" | "fail";
  warnings: string[];
}

const REQUIRED_SCRIPTS = ["dev", "build", "start", "test", "typecheck", "audit:safety", "audit:research"] as const;
const REQUIRED_ROUTES = [
  "/",
  "/data",
  "/strategy",
  "/strategy-lab",
  "/exit-lab",
  "/sizing-lab",
  "/rebate-matrix",
  "/fake-breakout",
  "/candidate-ranking",
  "/paper-replay",
  "/backtest",
  "/hedge",
  "/scan",
  "/permutation",
  "/replay",
  "/risk",
  "/safety",
  "/live-plan",
  "/research",
  "/tca",
  "/promotion",
  "/regime",
  "/datasets",
  "/artifacts",
  "/runs",
  "/exports",
  "/local-validation",
  "/strategy-lab-runbook",
  "/data-prep",
  "/kline-analysis",
  "/public-data",
  "/user-offline",
  "/user-offline-catalog",
  "/batch-trials",
  "/stability",
  "/portfolio-dossier",
  "/features",
  "/signals",
  "/execution-sim",
  "/decay",
  "/failure-memory",
  "/research-notes",
  "/human-review",
  "/portfolio-lab",
  "/risk-budget",
  "/real-trials"
] as const;

function routeToPath(route: string): string {
  return route === "/" ? "src/app/page.tsx" : `src/app${route}/page.tsx`;
}

function collectSourceFiles(root: string, dir: string): string[] {
  const base = join(root, dir);
  if (!existsSync(base)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(base)) {
    const fullPath = join(base, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) files.push(...collectSourceFiles(root, join(dir, entry)));
    else if (entry.endsWith(".tsx") || entry.endsWith(".ts")) files.push(fullPath);
  }
  return files;
}

function resolveRelativeImport(fromFile: string, importPath: string): string[] {
  const base = resolve(dirname(fromFile), importPath);
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")];
}

function importsAreKnown(projectRoot: string): boolean {
  const files = [...collectSourceFiles(projectRoot, "src/app"), ...collectSourceFiles(projectRoot, "src/components")];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const matches = text.matchAll(/from\s+["']([^"']+)["']/g);
    for (const match of matches) {
      const importPath = match[1] ?? "";
      if (!importPath.startsWith(".")) continue;
      if (!resolveRelativeImport(file, importPath).some((candidate) => existsSync(candidate))) return false;
    }
  }
  return true;
}

export function runBuildReadinessAudit(projectRoot = "."): BuildReadinessReport {
  const warnings: string[] = [];
  const packageJsonPath = join(projectRoot, "package.json");
  const packageJsonExists = existsSync(packageJsonPath);
  let scripts: Record<string, string> = {};
  if (packageJsonExists) {
    const parsed = JSON.parse(readFileSync(packageJsonPath, "utf8")) as { scripts?: Record<string, string> };
    scripts = parsed.scripts ?? {};
  } else {
    warnings.push("package_json_missing");
  }

  const requiredScripts = [...REQUIRED_SCRIPTS];
  const missingScripts = requiredScripts.filter((script) => typeof scripts[script] !== "string" || scripts[script]!.length === 0);
  if (missingScripts.length > 0) warnings.push("required_scripts_missing");

  const tsconfigExists = existsSync(join(projectRoot, "tsconfig.json"));
  if (!tsconfigExists) warnings.push("tsconfig_missing");

  const appRoutes = REQUIRED_ROUTES.map((route) => {
    const path = routeToPath(route);
    return { route, path, exists: existsSync(join(projectRoot, path)) };
  });
  const missingRoutes = appRoutes.filter((route) => !route.exists).map((route) => route.route);
  if (missingRoutes.length > 0) warnings.push("app_routes_missing");

  const componentImportsKnown = importsAreKnown(projectRoot);
  if (!componentImportsKnown) warnings.push("unknown_component_import");

  const docsExist = existsSync(join(projectRoot, "docs/frontend_build_readiness.md")) && existsSync(join(projectRoot, "docs/local_environment_verification.md"));
  if (!docsExist) warnings.push("build_readiness_docs_missing");

  const readinessVerdict = !packageJsonExists || missingScripts.length > 0 || !tsconfigExists || missingRoutes.length > 0 || !componentImportsKnown
    ? "fail"
    : warnings.length > 0
      ? "warning"
      : "pass";

  return {
    packageJsonExists,
    requiredScripts,
    missingScripts,
    tsconfigExists,
    appRoutes,
    missingRoutes,
    componentImportsKnown,
    docsExist,
    readinessVerdict,
    warnings
  };
}
