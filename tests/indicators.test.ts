import test from "node:test";
import assert from "node:assert/strict";
import { computeIndicators } from "../src/lib/indicators.ts";
import { generateMockOHLCV } from "../src/lib/mockData.ts";

test("indicator calculations do not change historical values when future bars are appended", () => {
  const firstWindow = generateMockOHLCV(80);
  const extended = [...firstWindow, ...generateMockOHLCV(30).map((bar, index) => ({ ...bar, timestamp: firstWindow.at(-1)!.timestamp + (index + 1) * 300000, close: bar.close * 1.5 }))];
  const firstIndicators = computeIndicators(firstWindow);
  const extendedIndicators = computeIndicators(extended);
  assert.equal(firstIndicators.ema20[50], extendedIndicators.ema20[50]);
  assert.equal(firstIndicators.rsi[50], extendedIndicators.rsi[50]);
  assert.equal(firstIndicators.atrPct[50], extendedIndicators.atrPct[50]);
});

test("required short-term indicator frame is populated after warmup", () => {
  const bars = generateMockOHLCV(260);
  const indicators = computeIndicators(bars);
  assert.notEqual(indicators.ema10[30], null);
  assert.notEqual(indicators.ema20[40], null);
  assert.notEqual(indicators.ema50[80], null);
  assert.notEqual(indicators.rsi[30], null);
  assert.notEqual(indicators.macdHistogram[60], null);
  assert.notEqual(indicators.vwap[40], null);
  assert.equal(indicators.abnormalVolumeFlag.length, bars.length);
});
