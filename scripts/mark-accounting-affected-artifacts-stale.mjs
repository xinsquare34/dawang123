import { markAccountingAffectedArtifactsStale, writeAccountingStaleArtifactReport } from "../src/lib/accountingStaleArtifactMarker.ts";

const report = writeAccountingStaleArtifactReport(markAccountingAffectedArtifactsStale());
console.log(JSON.stringify(report, null, 2));
