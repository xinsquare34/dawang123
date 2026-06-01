import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parsePrepareUserOfflineDataArgs } from "../src/lib/cliArgs.ts";
import { generateUserOfflineMetaTemplate, inferSymbolTimeframeFromFilename } from "../src/lib/metaTemplateGenerator.ts";
import { normalizeOfflineCsv, previewNormalizedOhlcvRows } from "../src/lib/offlineCsvNormalizer.ts";
import { validateUserOfflineDataPair } from "../src/lib/userOfflineDataIntake.ts";

function expandHome(path) {
  if (!path.startsWith("~/")) return path;
  return join(process.env.HOME ?? "", path.slice(2));
}

function printAndExit(payload, code) {
  const output = JSON.stringify(payload, null, 2);
  if (code === 0) console.log(output);
  else console.error(output);
  process.exit(code);
}

const args = parsePrepareUserOfflineDataArgs(process.argv.slice(2));
const inputPath = expandHome(args.input);
if (!existsSync(inputPath)) {
  printAndExit({ status: "BLOCKED", blockingReasons: ["input_csv_missing"], inputPath }, 2);
}

const csvText = readFileSync(inputPath, "utf8");
const preview = previewNormalizedOhlcvRows(csvText, args.previewRows);
if (preview.verdict === "blocked") {
  printAndExit({
    status: "BLOCKED",
    detectedSchema: preview.detectedSchema,
    missingRequiredFields: preview.missingRequiredFields,
    blockingReasons: preview.blockingReasons,
    warnings: preview.warnings
  }, 2);
}
if (args.strict && preview.warnings.length > 0) {
  printAndExit({
    status: "BLOCKED",
    detectedSchema: preview.detectedSchema,
    blockingReasons: ["strict_mode_csv_warnings"],
    warnings: preview.warnings
  }, 2);
}

const inferred = inferSymbolTimeframeFromFilename(basename(inputPath));
const symbol = args.symbol ?? inferred.symbol;
const timeframe = args.timeframe ?? inferred.timeframe;
if (!symbol || !timeframe) {
  printAndExit({
    status: "BLOCKED",
    blockingReasons: ["symbol_timeframe_required"],
    warnings: ["pass --symbol and --timeframe when filename cannot be inferred"]
  }, 2);
}

const normalizedCsv = normalizeOfflineCsv(csvText, preview.columnMapping);
mkdirSync(args.out, { recursive: true });
const outputBase = `${symbol}_${timeframe}_user_offline`;
const csvOutPath = join(args.out, `${outputBase}.csv`);
const metaOutPath = join(args.out, `${outputBase}.meta.json`);
if (!args.overwrite && (existsSync(csvOutPath) || (args.writeMeta && existsSync(metaOutPath)))) {
  printAndExit({
    status: "BLOCKED",
    blockingReasons: ["output_file_exists"],
    csvOutPath,
    metaOutPath,
    nextAction: "rerun with --overwrite true after manually confirming the existing local files may be replaced"
  }, 2);
}
const generatedMeta = generateUserOfflineMetaTemplate({
  csvFilename: `${outputBase}.csv`,
  symbol,
  timeframe,
  exchangeLabel: args.exchange,
  sourceLabel: "user_offline_export",
  timezone: "UTC"
});
if (!generatedMeta.readyToWrite) {
  printAndExit({
    status: "BLOCKED",
    blockingReasons: generatedMeta.missingFields,
    warnings: generatedMeta.warnings
  }, 2);
}

const readinessSummary = args.writeMeta
  ? validateUserOfflineDataPair(csvOutPath, metaOutPath)
  : null;

if (!args.dryRun) {
  writeFileSync(csvOutPath, `${normalizedCsv}\n`);
  if (args.writeMeta) writeFileSync(metaOutPath, `${JSON.stringify(generatedMeta.metadata, null, 2)}\n`);
}

const postWriteReadiness = !args.dryRun && args.writeMeta
  ? validateUserOfflineDataPair(csvOutPath, metaOutPath)
  : readinessSummary;

printAndExit({
  status: args.dryRun ? "DRY_RUN" : "PASS",
  csvOutPath,
  metaOutPath: args.writeMeta ? metaOutPath : null,
  wroteCsv: !args.dryRun,
  wroteMeta: !args.dryRun && args.writeMeta,
  dryRun: args.dryRun,
  overwrite: args.overwrite,
  strict: args.strict,
  detectedSchema: preview.detectedSchema,
  columnMapping: preview.columnMapping,
  normalizedPreviewRows: preview.normalizedPreviewRows,
  blockingReasons: preview.blockingReasons,
  warnings: [
    ...preview.warnings,
    ...(!args.writeMeta ? ["meta_not_written_by_request"] : []),
    ...(postWriteReadiness?.warnings ?? [])
  ],
  readinessSummary: postWriteReadiness ? {
    readyForTrial: postWriteReadiness.readyForTrial,
    rowCount: postWriteReadiness.rowCount,
    contractVerdict: postWriteReadiness.contractVerdict,
    dataQualityVerdict: postWriteReadiness.dataQualityVerdict,
    blockingReasons: postWriteReadiness.blockingReasons
  } : {
    readyForTrial: false,
    rowCount: preview.normalizedPreviewRows.length,
    contractVerdict: "not_checked",
    dataQualityVerdict: "not_checked",
    blockingReasons: args.writeMeta ? [] : ["meta_not_written"]
  },
  nextCommand: `node scripts/run-single-strategy-lab.mjs --csv ${csvOutPath} --meta ${metaOutPath} --strategy-family trend_momentum --strategy-version trend_momentum_v1 --out data/research/strategy_lab_runs/`,
  nextTrialCommand: `node scripts/run-first-real-dataset-trial.mjs --csv ${csvOutPath} --meta ${metaOutPath} --strategy trend_momentum_v1 --out data/research/real_offline_trials/`,
  safetyBoundary: "local files only; no network, no credential material, no real orders"
}, 0);
