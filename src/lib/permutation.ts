import type { PermutationResult } from "./types.ts";

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(values: number[], random: () => number): number[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const tmp = copy[index] ?? 0;
    copy[index] = copy[swapIndex] ?? 0;
    copy[swapIndex] = tmp;
  }
  return copy;
}

function chunk(values: number[], blockSize: number): number[][] {
  const blocks: number[][] = [];
  for (let index = 0; index < values.length; index += blockSize) {
    blocks.push(values.slice(index, index + blockSize));
  }
  return blocks;
}

function metric(values: number[]): number {
  let equity = 1;
  let peak = 1;
  let maxDrawdown = 0;
  for (const value of values) {
    equity += value;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, peak <= 0 ? 1 : (peak - equity) / peak);
  }
  const total = equity - 1;
  return total / Math.max(maxDrawdown, 1e-9);
}

export function classifyPermutationPValue(pValue: number): PermutationResult["verdict"] {
  if (pValue > 0.05) return "reject";
  if (pValue > 0.01) return "weak_pass";
  return "pass_to_next_validation";
}

export function runPermutationTest(input: {
  returns: number[];
  iterations?: number;
  seed?: number;
  actualMetric?: number;
  actualMetricName?: string;
}): PermutationResult {
  const requestedPermutationCount = input.iterations ?? 1000;
  const warnings: string[] = [];
  if (requestedPermutationCount < 500) warnings.push("permutation_count_below_minimum_raised_to_500");
  if (input.returns.length === 0) {
    return {
      actualMetricName: input.actualMetricName ?? "return_over_max_drawdown",
      actualMetric: input.actualMetric ?? 0,
      permutationCount: 0,
      requestedPermutationCount,
      tail: "one_tail",
      nullDistribution: [],
      permutationMean: 0,
      permutationStd: 0,
      percentile: 0,
      pValue: 1,
      verdict: "reject",
      warnings: [...warnings, "empty_return_series"]
    };
  }
  const iterations = Math.max(500, requestedPermutationCount);
  const random = mulberry32(input.seed ?? 42);
  const actualMetric = input.actualMetric ?? metric(input.returns);
  const distribution: number[] = [];
  for (let index = 0; index < iterations; index += 1) {
    distribution.push(metric(shuffle(input.returns, random)));
  }
  const mean = distribution.reduce((sum, value) => sum + value, 0) / distribution.length;
  const variance = distribution.reduce((sum, value) => sum + (value - mean) ** 2, 0) / distribution.length;
  const std = Math.sqrt(variance);
  const atLeastActual = distribution.filter((value) => value >= actualMetric).length;
  const percentile = distribution.filter((value) => value <= actualMetric).length / distribution.length;
  const pValue = (atLeastActual + 1) / (distribution.length + 1);
  const verdict = classifyPermutationPValue(pValue);
  return {
    actualMetricName: input.actualMetricName ?? "return_over_max_drawdown",
    actualMetric,
    permutationCount: iterations,
    requestedPermutationCount,
    tail: "one_tail",
    nullDistribution: distribution,
    permutationMean: mean,
    permutationStd: std,
    percentile,
    pValue,
    verdict,
    warnings
  };
}

export interface BlockPermutationResult {
  pValue: number;
  nullDistribution: number[];
  blockSize: number;
  warning: string | null;
  verdict: PermutationResult["verdict"];
  actualMetric: number;
  permutationCount: number;
}

export function blockPermutationTest(input: {
  returns: number[];
  blockSize: 5 | 10 | 20;
  permutationCount?: number;
  seed?: number;
  metric?: "return_over_max_drawdown";
}): BlockPermutationResult {
  const warning = input.returns.length < input.blockSize * 4 ? "sample_too_small_for_block_permutation" : null;
  if (input.returns.length === 0) {
    return {
      pValue: 1,
      nullDistribution: [],
      blockSize: input.blockSize,
      warning: warning ?? "empty_return_series",
      verdict: "reject",
      actualMetric: 0,
      permutationCount: 0
    };
  }
  const permutationCount = Math.max(500, input.permutationCount ?? 1000);
  const random = mulberry32(input.seed ?? 1337);
  const blocks = chunk(input.returns, input.blockSize);
  const actualMetric = metric(input.returns);
  const nullDistribution: number[] = [];
  for (let index = 0; index < permutationCount; index += 1) {
    const shuffledBlocks = shuffle(
      blocks.map((_, blockIndex) => blockIndex),
      random
    ).flatMap((blockIndex) => blocks[blockIndex] ?? []);
    nullDistribution.push(metric(shuffledBlocks));
  }
  const atLeastActual = nullDistribution.filter((value) => value >= actualMetric).length;
  const pValue = (atLeastActual + 1) / (nullDistribution.length + 1);
  return {
    pValue,
    nullDistribution,
    blockSize: input.blockSize,
    warning,
    verdict: classifyPermutationPValue(pValue),
    actualMetric,
    permutationCount
  };
}
