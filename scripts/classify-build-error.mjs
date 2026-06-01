import { existsSync, readFileSync } from "node:fs";
import { classifyBuildError, formatBuildTriageReport } from "../src/lib/localBuildTroubleshooter.ts";

function parseArgs(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    if (!token.startsWith("--")) continue;
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`missing value for ${token}`);
    values.set(token.slice(2), value);
    index += 1;
  }
  return values;
}

const args = parseArgs(process.argv.slice(2));
const errorFile = args.get("error-file");
if (!errorFile || !existsSync(errorFile)) {
  console.error(JSON.stringify({ status: "BLOCKED", reason: "error_file_required" }, null, 2));
  process.exit(2);
}

const buildCase = classifyBuildError(readFileSync(errorFile, "utf8"));
console.log(JSON.stringify({
  status: "PASS",
  category: buildCase.category,
  report: formatBuildTriageReport(buildCase)
}, null, 2));
