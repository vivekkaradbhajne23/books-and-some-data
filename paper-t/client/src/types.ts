export interface Instrument {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE' | 'MCX';
  segment: 'INDEX' | 'COMMODITY';
  lotSize: number;
  strikeStep: number;
  tickSize: number;
  unit: string;
  description: string;
  marketHours: { start: string; end: string };
}

export interface Quote {
  symbol: string;
  price: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  change: number;
  changePct: number;
  source: string;
  marketOpen: boolean;
  updatedAt: number;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SignalMarker {
  time: number;
  position: 'belowBar' | 'aboveBar';
  color: string;
  shape: 'arrowUp' | 'arrowDown';
  text: string;
  action: 'BUY' | 'SELL';
  price: number;
  confidence: number;
}

export interface OverlayPoint {
  time: number;
  emaFast: number | null;
  emaSlow: number | null;
  emaTrend: number | null;
  vwap: number | null;
  supertrend: number | null;
  supertrendDir: number | null;
  bbUpper: number | null;
  bbLower: number | null;
  rsi: number | null;
  macdHist: number | null;
}

export interface SignalInfo {
  action: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  bullScore: number;
  bearScore: number;
  reasons: string[];
  indicators: {
    price: number;
    emaFast: number | null;
    emaSlow: number | null;
    emaTrend: number | null;
    rsi: number | null;
    macd: number | null;
    macdSignal: number | null;
    macdHist: number | null;
    supertrend: number | null;
    supertrendDir: number | null;
    vwap: number | null;
    adx: number | null;
    atr: number | null;
    bbUpper: number | null;
    bbLower: number | null;
  };
}

export interface OptionSideData {
  contractName: string;
  ltp: number;
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  iv: number;
  oi: number;
  chgOi: number;
  volume: number;
}

export interface OptionChainRow {
  strike: number;
  isAtm: boolean;
  moneyness: string;
  source: string;
  CE: OptionSideData;
  PE: OptionSideData;
}

export interface OptionChain {
  symbol: string;
  spotPrice: number;
  atmStrike: number;
  expiryLabel: string;
  dteDays: number;
  pcr: number;
  maxPainStrike: number;
  resistanceStrike: number;
  supportStrike: number;
  totalCeOi: number;
  totalPeOi: number;
  rows: OptionChainRow[];
}

export interface OptionRecommendation {
  recommendation: string;
  side: 'CE' | 'PE' | null;
  contractName: string;
  strike: number;
  expiryLabel: string;
  dteDays: number;
  confidence: number;
  entryPrice: number | null;
  stopLoss: number | null;
  target1: number | null;
  target2: number | null;
  trailingTrigger?: number | null;
  riskReward: string | null;
  lotSize: number;
  capitalRequired: number | null;
  greeks: {
    delta: number;
    gamma: number;
    theta: number;
    vega: number;
    iv: number;
  } | null;
  strikeRationale: string;
  whenToBuy?: string[];
  whenToSell: string[];
  reasons: string[];
  pcr: number;
  maxPainStrike: number;
  supportStrike: number;
  resistanceStrike: number;
}

export interface CustomRule {
  id: string;
  side: 'BUY' | 'SELL';
  left: string;
  op: '>' | '<' | 'cross_above' | 'cross_below';
  right: string;
  value: number;
}

export interface StrategyConfig {
  id: string;
  name: string;
  description: string;
  params: {
    emaFast: number;
    emaSlow: number;
    emaTrend: number;
    rsiPeriod: number;
    rsiOverbought: number;
    rsiOversold: number;
    macdFast: number;
    macdSlow: number;
    macdSignal: number;
    bbPeriod: number;
    bbStdDev: number;
    superTrendPeriod: number;
    superTrendMultiplier: number;
    adxPeriod: number;
    adxThreshold: number;
    atrPeriod: number;
  };
  filters: {
    useVwapFilter: boolean;
    useAdxFilter: boolean;
    useRsiFilter: boolean;
    useEmaTrendFilter: boolean;
  };
  risk: {
    capitalPerTradePct: number;
    stopLossPct: number;
    targetPct: number;
    trailingSlPct: number;
    useAtrSlTp: boolean;
    atrSlMult: number;
    atrTpMult: number;
    maxOpenPositions: number;
    lotMultiplier: number;
    tradeMode: 'OPTIONS' | 'FUTURES';
  };
  customRules: CustomRule[];
}

export interface Position {
  id: string;
  symbol: string;
  exchange: string;
  contractName: string;
  instrumentType: 'OPTION' | 'FUTURES';
  optionType: 'CE' | 'PE' | null;
  strike: number | null;
  expiryLabel: string;
  side: 'BUY' | 'SELL';
  lots: number;
  lotSize: number;
  qty: number;
  entryPrice: number;
  ltp: number;
  marginBlocked: number;
  stopLoss: number | null;
  target: number | null;
  trailingSlPct: number;
  iv: number;
  unrealizedPnl: number;
  unrealizedPct: number;
  reason: string;
  auto: boolean;
  openedAt: string;
}

export interface TradeRecord {
  id: string;
  symbol: string;
  exchange: string;
  contractName: string;
  instrumentType: string;
  side: string;
  qty: number;
  lots: number;
  entryPrice: number;
  exitPrice: number;
  grossPnl: number;
  charges: number;
  netPnl: number;
  returnPct: number;
  entryReason: string;
  exitReason: string;
  auto: boolean;
  openedAt: string;
  closedAt: string;
}

export interface SignalLogItem {
  id: string;
  time: string;
  symbol: string;
  type: string;
  message: string;
}

export interface PortfolioSummary {
  initialCapital: number;
  cash: number;
  usedMargin: number;
  unrealizedPnl: number;
  realizedPnl: number;
  totalPnl: number;
  totalPnlPct: number;
  totalEquity: number;
  totalCharges: number;
  winRate: number;
  totalTrades: number;
  simulateCharges: boolean;
  autoTradeEnabled: boolean;
  autoTradeSymbols: string[];
  minAutoConfidence: number;
  positions: Position[];
  trades: TradeRecord[];
  signalsLog: SignalLogItem[];
}
