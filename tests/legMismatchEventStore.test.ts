import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadLegMismatchEvents, saveLegMismatchEvents } from "../src/lib/legMismatchEventStore.ts";

const event = { eventId: "e", replayId: "r", datasetVersionId: "d", timestamp: 1, type: "partial_mismatch" as const, severity: "medium" as const, estimatedCost: 1, actionTaken: "rebalance_simulated" as const, notes: "test" };

test("mismatch store saves events", () => {
  assert.equal(saveLegMismatchEvents({ replayId: "r", datasetVersionId: "d", events: [event], root: mkdtempSync(join(tmpdir(), "mismatch-")) }).eventCount, 1);
});

test("mismatch store loads events", () => {
  const artifact = saveLegMismatchEvents({ replayId: "r", datasetVersionId: "d", events: [event], root: mkdtempSync(join(tmpdir(), "mismatch-")) });
  assert.equal(loadLegMismatchEvents(artifact.path).length, 1);
});

test("mismatch store passes medium event", () => {
  assert.equal(saveLegMismatchEvents({ replayId: "r", datasetVersionId: "d", events: [event], root: mkdtempSync(join(tmpdir(), "mismatch-")) }).verdict, "pass");
});

test("mismatch store warns high event", () => {
  assert.equal(saveLegMismatchEvents({ replayId: "r", datasetVersionId: "d", events: [{ ...event, severity: "high" }], root: mkdtempSync(join(tmpdir(), "mismatch-")) }).verdict, "warning");
});

test("mismatch store blocks critical event", () => {
  assert.equal(saveLegMismatchEvents({ replayId: "r", datasetVersionId: "d", events: [{ ...event, severity: "critical" }], root: mkdtempSync(join(tmpdir(), "mismatch-")) }).verdict, "blocked");
});
