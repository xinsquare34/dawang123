import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { generateUserOfflineMetaTemplate, inferSymbolTimeframeFromFilename } from "../src/lib/metaTemplateGenerator.ts";
import { normalizeOfflineCsv, previewNormalizedOhlcvRows } from "../src/lib/offlineCsvNormalizer.ts";

function parseArgs(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? "";
    if (!token.startsWith("--")) continue;
    if (token === "--overwrite") {
      values.set("overwrite", "true");
      continue;
    }
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`missing value for ${token}`);
    values.set(token.slice(2), value);
    index += 1;
  }
  return values;
}

function expandHome(path) {
  if (!path.startsWith("~/")) return path;
  return join(process.env.HOME ?? "", path.slice(2));
}

const args = parseArgs(process.argv.slice(2));
const inputDir = expandHome(args.get("input-dir") ?? "");
const out = args.get("out") ?? "data/user_offline";
const exchange = args.get("exchange") ?? "user_provided_exchange_name";
const overwrite = args.get("overwrite") === "true";
if (!inputDir || !existsSync(inputDir)) {
  console.error(JSON.stringify({ status: "BLOCKED", reason: "input_dir_required" }, null, 2));
  process.exit(2);
}
mkdirSync(out, { recursive: true });

const files = readdirSync(inputDir).filter((file) => file.endsWith(".csv"));
const outputFiles = [];
const warnings = [];
let preparedCount = 0;
let blockedCount = 0;
for (const file of files) {
  const inputPath = join(inputDir, file);
  const csvText = readFileSync(inputPath, "utf8");
  const preview = previewNormalizedOhlcvRows(csvText, 5);
  const inferred = inferSymbolTimeframeFromFilename(file);
  if (preview.verdict === "blocked" || !inferred.symbol || !inferred.timeframe) {
    blockedCount += 1;
    warnings.push(`${file}:${preview.blockingReasons.join(",") || "symbol_timeframe_not_inferred"}`);
    continue;
  }
  const outputBase = `${inferred.symbol}_${inferred.timeframe}_user_offline`;
  const csvOutPath = join(out, `${outputBase}.csv`);
  const metaOutPath = join(out, `${outputBase}.meta.json`);
  if (!overwrite && (existsSync(csvOutPath) || existsSync(metaOutPath))) {
    blockedCount += 1;
    warnings.push(`${file}:output_exists`);
    continue;
  }
  const normalized = normalizeOfflineCsv(csvText, preview.columnMapping);
  const generatedMeta = generateUserOfflineMetaTemplate({
    csvFilename: basename(csvOutPath),
    symbol: inferred.symbol,
    timeframe: inferred.timeframe,
    exchangeLabel: exchange
  });
  if (!generatedMeta.readyToWrite) {
    blockedCount += 1;
    warnings.push(`${file}:meta_template_not_ready`);
    continue;
  }
  writeFileSync(csvOutPath, `${normalized}\n`);
  writeFileSync(metaOutPath, `${JSON.stringify(generatedMeta.metadata, null, 2)}\n`);
  preparedCount += 1;
  outputFiles.push(csvOutPath, metaOutPath);
}

console.log(JSON.stringify({
  status: blockedCount > 0 ? "WARNING" : "PASS",
  inputCount: files.length,
  preparedCount,
  blockedCount,
  warnings,
  outputFiles,
  nextCommands: preparedCount > 0 ? ["node scripts/run-batch-real-dataset-trials.mjs --input-dir data/user_offline/ --strategy trend_momentum_v1 --out data/research/real_offline_trials/"] : []
}, null, 2));
