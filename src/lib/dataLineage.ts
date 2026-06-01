import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createHash } from "node:crypto";

export interface DataLineageRecord {
  datasetId: string;
  parentDatasetId: string | null;
  transformType: "import" | "clean" | "resample" | "label" | "split";
  transformConfigHash: string;
  createdAt: string;
  inputHash: string;
  outputHash: string;
  notes: string[];
}

interface DataLineageStore {
  records: DataLineageRecord[];
}

function readStore(path = "data/research/data_lineage.json"): DataLineageStore {
  if (!existsSync(path)) return { records: [] };
  return JSON.parse(readFileSync(path, "utf8")) as DataLineageStore;
}

function writeStore(store: DataLineageStore, path = "data/research/data_lineage.json"): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`);
}

export function hashTransformConfig(config: unknown): string {
  return createHash("sha256").update(JSON.stringify(config)).digest("hex");
}

export function recordDataTransform(input: Omit<DataLineageRecord, "createdAt" | "transformConfigHash"> & {
  transformConfig: unknown;
  lineagePath?: string;
}): DataLineageRecord {
  const record: DataLineageRecord = {
    datasetId: input.datasetId,
    parentDatasetId: input.parentDatasetId,
    transformType: input.transformType,
    transformConfigHash: hashTransformConfig(input.transformConfig),
    createdAt: new Date().toISOString(),
    inputHash: input.inputHash,
    outputHash: input.outputHash,
    notes: input.notes
  };
  const store = readStore(input.lineagePath);
  store.records.push(record);
  writeStore(store, input.lineagePath);
  return record;
}

export function listDataLineageRecords(lineagePath?: string): DataLineageRecord[] {
  return readStore(lineagePath).records;
}
