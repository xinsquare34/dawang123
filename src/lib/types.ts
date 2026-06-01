export type Verdict = "pass" | "warning" | "reject" | "weak" | "sample_too_small" | "needs_more_data" | "reject_for_live" | "unreliable" | "blocked";

export type SafetyMode =
  | "Research"
  | "Backtest"
  | "Paper"
  | "Dry-run"
  | "Testnet-ready"
  | "Manual Review Candidate";

export type ForbiddenMode =
  | "Live Auto Trading"
  | "Real Exchange Execution"
  | "Rebate Farming"
  | "Self Trading";

export type Side = "long" | "short";
export type AccountSideBias = Side | "neutral";
export type AccountAction = "long" | "close_long" | "short" | "close_short";
export type RegimeName =
  | "trend_up"
  | "trend_down"
  | "range"
  | "breakout"
  | "confirmed_breakout"
  | "confirmed_breakdown"
  | "failed_breakout"
  | "panic"
  | "rebound_after_crash"
  | "high_volatility"
  | "low_volatility"
  | "low_liquidity"
  | "news_shock"
  | "unknown";

export interface SafetyBoundary {
  canCallExchangeNow: false;
  canSubmitOrderNow: false;
  canUseRealApiKeyNow: false;
  canSelfTradeNow: false;
  canWashTradeNow: false;
  canFarmRebateNow: false;
  canReleaseToLiveNow: false;
  canAutoTradeNow: false;
  noRealOrders: true;
  noExchangeCalls: true;
  manualReviewRequired: true;
  testnetOnly: true;
  researchOnlyDefault: true;
}

export interface SafetyStatus {
  status: "SYSTEM SAFE" | "SYSTEM BLOCKED";
  blocked: boolean;
  message: "RESEARCH BOUNDARY VERIFIED" | "SAFETY BOUNDARY VIOLATION";
  violations: string[];
  allowedModes: SafetyMode[];
  forbiddenModes: ForbiddenMode[];
}

export type ForbiddenKeywordClassification = "forbidden_implementation" | "documentation_only" | "test_only" | "mock_only" | "unknown";

export interface ForbiddenKeywordMatch {
  keyword: string;
  filePath: string;
  line: number;
  classification: ForbiddenKeywordClassification;
  text: string;
}

export interface ForbiddenExecutionScanReport {
  status: "PASS" | "WARNING" | "BLOCKED";
  matches: ForbiddenKeywordMatch[];
  blockedMatches: ForbiddenKeywordMatch[];
  warningMatches: ForbiddenKeywordMatch[];
  notes: string[];
}

export interface OHLCVBar {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  symbol?: string | undefined;
  timeframe?: string | undefined;
  quoteVolume?: number;
  trades?: number;
  takerBuyVolume?: number;
  takerSellVolume?: number;
  bidPriceLevels?: number[];
  askPriceLevels?: number[];
  bidSizeLevels?: number[];
  askSizeLevels?: number[];
  spread?: number;
  spreadPct?: number;
  orderBookImbalance?: number;
  depthChange?: number;
  cancellationRate?: number;
}

export interface DataQualityReport {
  rowCount: number;
  startTime: number | null;
  endTime: number | null;
  missingRows: number;
  duplicateRows: number;
  abnormalPriceCount: number;
  zeroVolumeCount: number;
  timestampGapCount: number;
  dataCompletenessScore: number;
  verdict: "pass" | "warning" | "reject";
}

export interface IndicatorFrame {
  ema10: Array<number | null>;
  ema20: Array<number | null>;
  ema50: Array<number | null>;
  ema200: Array<number | null>;
  ema20Slope: Array<number | null>;
  adx: Array<number | null>;
  rsi: Array<number | null>;
  roc: Array<number | null>;
  macdHistogram: Array<number | null>;
  return3: Array<number | null>;
  return5: Array<number | null>;
  return10: Array<number | null>;
  return20: Array<number | null>;
  atr: Array<number | null>;
  atrPct: Array<number | null>;
  realizedVolatility: Array<number | null>;
  candleRange: Array<number | null>;
  wickRatio: Array<number | null>;
  bodyRatio: Array<number | null>;
  volumeMA20: Array<number | null>;
  volumeZScore: Array<number | null>;
  volumeRatio: Array<number | null>;
  abnormalVolumeFlag: boolean[];
  vwap: Array<number | null>;
  vwapDeviation: Array<number | null>;
  bollingerUpper: Array<number | null>;
  bollingerMid: Array<number | null>;
  bollingerLower: Array<number | null>;
  zScoreDistance: Array<number | null>;
  relativeStrengthVsBTC: Array<number | null>;
  relativeStrengthVsETH: Array<number | null>;
  spreadPct: Array<number | null>;
  bidDepth: Array<number | null>;
  askDepth: Array<number | null>;
  orderBookImbalance: Array<number | null>;
  cancellationRate: Array<number | null>;
  liquidityVacuumScore: Array<number | null>;
  estimatedSlippagePct: Array<number | null>;
}

export interface MarketRegime {
  currentRegime: RegimeName;
  confidence: number;
  allowedStrategies: string[];
  blockedStrategies: string[];
  riskFlags: string[];
  reason: string;
}

export interface CostModelInput {
  notional: number;
  feeRate: number;
  rebateRate: number;
  spreadPct: number;
  slippagePct: number;
  fundingRate: number;
  holdingPeriodFactor: number;
  grossPnL: number;
}

export interface CostBreakdown {
  grossPnL: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  slippageCost: number;
  fundingCost: number;
  netPnLAfterAllCosts: number;
}

export interface RebateAuditInput {
  grossPnL: number;
  withRebatePnL: number;
  withoutRebatePnL: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  slippageCost: number;
  fundingCost: number;
  netPnLAfterAllCosts: number;
  tradeCount: number;
  avgEdgePerTrade: number;
  estimatedCostBuffer: number;
}

export interface RebateAuditReport {
  grossPnL: number;
  withoutRebatePnL: number;
  withRebatePnL: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  slippageCost: number;
  fundingCost: number;
  netPnLAfterAllCosts: number;
  rebateDependency: "low" | "medium" | "high";
  rebatePnLShare: number;
  rebateDependencyScore: number;
  possibleFeeFarmingPattern: boolean;
  verdict: "continue_validation" | "reject" | "reject_for_live";
  reason: string;
  reasons: string[];
}

export interface Position {
  id: string;
  side: Side;
  entryPrice: number;
  quantity: number;
  entryBar: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  trailingStartPct: number;
  trailingCallbackPct: number;
  peakPrice: number;
  troughPrice: number;
}

export interface TradeRecord {
  id: string;
  accountId: string;
  side: Side;
  entryBar: number;
  exitBar: number;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  grossPnL: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  slippageCost: number;
  fundingCost: number;
  netPnLAfterAllCosts: number;
  mfe: number;
  mae: number;
  failureReason: string;
  source: "MarketSimulator";
  counterparty: "external_virtual_market";
}

export interface VirtualAccount {
  id: string;
  name: string;
  sideBias: AccountSideBias;
  allowedActions: AccountAction[];
  virtualBalanceUSDT: number;
  equity: number;
  openPositions: Position[];
  realizedPnL: number;
  unrealizedPnL: number;
  feePaid: number;
  rebateReceived: number;
  netFee: number;
  slippageCost: number;
  fundingCost: number;
  maxDrawdown: number;
  peakEquity: number;
  tradeHistory: TradeRecord[];
}

export interface HedgeBook {
  longExposure: number;
  shortExposure: number;
  netExposure: number;
  grossExposure: number;
  hedgeRatio: number;
  directionPnL: number;
  basisPnL: number;
  feePnL: number;
  rebatePnL: number;
  slippageCost: number;
  fundingCost: number;
  netPnLAfterAllCosts: number;
  hedgeEffectiveness: number;
  rebateDependencyScore: number;
  riskState: "normal" | "blocked_new_entries" | "hedge_failure" | "reject";
  riskFlags: string[];
}

export interface StrategySignal {
  barIndex: number;
  side: Side;
  action: "simulate_observe" | "wait_retest" | "reject_signal";
  strategyId: string;
  confidence: number;
  reason: string;
}

export interface BacktestOptions {
  strategyId: "trend_momentum" | "mean_reversion" | "hedge_vol_capture";
  initialBalance: number;
  makerFeeRate: number;
  takerFeeRate: number;
  rebateRate: number;
  slippagePct: number;
  fundingRate: number;
  riskPerTradePct: number;
  strategyParams?: Record<string, number>;
  dataSource?: "real_ohlcv" | "mock";
  maxBarsInTrade?: number;
}

export interface PerformanceReport {
  strategyId: string;
  dataSource: "real_ohlcv" | "mock" | "blocked";
  params: Record<string, number | string | boolean>;
  grossPnL: number;
  feePaid: number;
  rebateReceived: number;
  effectiveFee: number;
  slippageCost: number;
  fundingCost: number;
  withoutRebatePnL: number;
  netPnLAfterAllCosts: number;
  grossReturn: number;
  netReturn: number;
  netReturnAfterFee: number;
  netReturnAfterRebate: number;
  netReturnAfterSlippage: number;
  netReturnAfterFunding: number;
  maxDrawdown: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  sharpe: number;
  sortino: number;
  tradeCount: number;
  avgHoldBars: number;
  avgWin: number;
  avgLoss: number;
  maxConsecutiveLosses: number;
  feePnLShare: number;
  rebateDependencyScore: number;
  hedgeEffectiveness: number;
  netExposureAvg: number;
  netExposureMax: number;
  verdict: Verdict;
  reasons: string[];
  equityCurve: number[];
  drawdownCurve: number[];
  tradeJournal: TradeRecord[];
  hedgeBook: HedgeBook;
  safety: SafetyStatus;
}

export interface MultipleTestingLedger {
  testedStrategies: string[];
  testedParameterSets: number;
  testedSymbols: string[];
  testedTimeframes: string[];
  selectedBest: string[];
  rejectedCount: number;
  passedCount: number;
  overfitWarning: boolean;
  ledgerRequired: true;
  ledgerPresent: boolean;
  singlePointBestWarning: boolean;
  outOfSampleRejected: boolean;
}

export interface PermutationResult {
  actualMetricName: string;
  actualMetric: number;
  permutationCount: number;
  requestedPermutationCount: number;
  tail: "one_tail";
  nullDistribution: number[];
  permutationMean: number;
  permutationStd: number;
  percentile: number;
  pValue: number;
  verdict: "reject" | "weak_pass" | "pass_to_next_validation";
  warnings: string[];
}

export interface LiveReadinessScore {
  score: number;
  grade: "forbidden" | "continue_observation" | "paper_dry_run_allowed" | "manual_small_test_plan_allowed" | "manual_live_test_candidate";
  components: Record<string, number>;
  reasons: string[];
  canExecuteLive: false;
}
