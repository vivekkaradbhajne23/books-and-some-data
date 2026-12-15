import { EMA, SMA, RSI, MACD, BollingerBands, ADX, ATR } from 'technicalindicators';

export const DEFAULT_STRATEGY_PRESETS = {
  supertrend_adx: {
    id: 'supertrend_adx',
    name: 'SuperTrend + ADX Breakout',
    description: 'Popular Indian intraday trend strategy combining SuperTrend flips with ADX trend strength & VWAP.',
    params: {
      emaFast: 9,
      emaSlow: 21,
      emaTrend: 50,
      rsiPeriod: 14,
      rsiOverbought: 72,
      rsiOversold: 28,
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      bbPeriod: 20,
      bbStdDev: 2,
      superTrendPeriod: 10,
      superTrendMultiplier: 3.0,
      adxPeriod: 14,
      adxThreshold: 18,
      atrPeriod: 14,
    },
    filters: {
      useVwapFilter: true,
      useAdxFilter: true,
      useRsiFilter: true,
      useEmaTrendFilter: false,
    },
    risk: {
      capitalPerTradePct: 15,
      stopLossPct: 1.0,
      targetPct: 2.2,
      trailingSlPct: 0.7,
      useAtrSlTp: true,
      atrSlMult: 1.5,
      atrTpMult: 3.0,
      maxOpenPositions: 4,
      lotMultiplier: 1,
      tradeMode: 'OPTIONS',
    },
    customRules: [
      { id: 'r1', side: 'BUY', left: 'SUPERTREND_DIR', op: '>', right: 'NUMBER', value: 0 },
      { id: 'r2', side: 'BUY', left: 'EMA_FAST', op: '>', right: 'EMA_SLOW', value: 0 },
      { id: 'r3', side: 'SELL', left: 'SUPERTREND_DIR', op: '<', right: 'NUMBER', value: 0 },
      { id: 'r4', side: 'SELL', left: 'EMA_FAST', op: '<', right: 'EMA_SLOW', value: 0 },
    ],
  },
  ema_rsi_vwap: {
    id: 'ema_rsi_vwap',
    name: 'EMA 9/21 Crossover + RSI + VWAP',
    description: 'Classic NIFTY/SENSEX scalping setup: fast EMA crossover confirmed by RSI momentum and VWAP.',
    params: {
      emaFast: 9,
      emaSlow: 21,
      emaTrend: 50,
      rsiPeriod: 14,
      rsiOverbought: 75,
      rsiOversold: 25,
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      bbPeriod: 20,
      bbStdDev: 2,
      superTrendPeriod: 10,
      superTrendMultiplier: 2.5,
      adxPeriod: 14,
      adxThreshold: 15,
      atrPeriod: 14,
    },
    filters: {
      useVwapFilter: true,
      useAdxFilter: false,
      useRsiFilter: true,
      useEmaTrendFilter: false,
    },
    risk: {
      capitalPerTradePct: 12,
      stopLossPct: 0.8,
      targetPct: 1.8,
      trailingSlPct: 0.6,
      useAtrSlTp: true,
      atrSlMult: 1.2,
      atrTpMult: 2.5,
      maxOpenPositions: 4,
      lotMultiplier: 1,
      tradeMode: 'OPTIONS',
    },
    customRules: [
      { id: 'r1', side: 'BUY', left: 'EMA_FAST', op: 'cross_above', right: 'EMA_SLOW', value: 0 },
      { id: 'r2', side: 'SELL', left: 'EMA_FAST', op: 'cross_below', right: 'EMA_SLOW', value: 0 },
    ],
  },
  macd_bollinger: {
    id: 'macd_bollinger',
    name: 'MACD + Bollinger Volatility Swing',
    description: 'Captures MCX & Index momentum breakouts when MACD histogram turns with Bollinger Band expansion.',
    params: {
      emaFast: 12,
      emaSlow: 26,
      emaTrend: 50,
      rsiPeriod: 14,
      rsiOverbought: 78,
      rsiOversold: 22,
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      bbPeriod: 20,
      bbStdDev: 2,
      superTrendPeriod: 10,
      superTrendMultiplier: 3.0,
      adxPeriod: 14,
      adxThreshold: 16,
      atrPeriod: 14,
    },
    filters: {
      useVwapFilter: false,
      useAdxFilter: false,
      useRsiFilter: true,
      useEmaTrendFilter: false,
    },
    risk: {
      capitalPerTradePct: 15,
      stopLossPct: 1.2,
      targetPct: 2.5,
      trailingSlPct: 0.8,
      useAtrSlTp: true,
      atrSlMult: 1.6,
      atrTpMult: 3.2,
      maxOpenPositions: 3,
      lotMultiplier: 1,
      tradeMode: 'OPTIONS',
    },
    customRules: [
      { id: 'r1', side: 'BUY', left: 'MACD_HIST', op: '>', right: 'NUMBER', value: 0 },
      { id: 'r2', side: 'SELL', left: 'MACD_HIST', op: '<', right: 'NUMBER', value: 0 },
    ],
  },
  confluence: {
    id: 'confluence',
    name: 'Multi-Indicator AI Confluence',
    description: 'Scores EMA, SuperTrend, RSI, MACD, VWAP, and ADX simultaneously for high-conviction option entries.',
    params: {
      emaFast: 9,
      emaSlow: 21,
      emaTrend: 50,
      rsiPeriod: 14,
      rsiOverbought: 74,
      rsiOversold: 26,
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      bbPeriod: 20,
      bbStdDev: 2,
      superTrendPeriod: 10,
      superTrendMultiplier: 3.0,
      adxPeriod: 14,
      adxThreshold: 18,
      atrPeriod: 14,
    },
    filters: {
      useVwapFilter: true,
      useAdxFilter: true,
      useRsiFilter: true,
      useEmaTrendFilter: true,
    },
    risk: {
      capitalPerTradePct: 18,
      stopLossPct: 0.9,
      targetPct: 2.2,
      trailingSlPct: 0.65,
      useAtrSlTp: true,
      atrSlMult: 1.4,
      atrTpMult: 2.8,
      maxOpenPositions: 4,
      lotMultiplier: 1,
      tradeMode: 'OPTIONS',
    },
    customRules: [
      { id: 'r1', side: 'BUY', left: 'RSI', op: '>', right: 'NUMBER', value: 52 },
      { id: 'r2', side: 'SELL', left: 'RSI', op: '<', right: 'NUMBER', value: 48 },
    ],
  },
};

function computeSuperTrend(candles, period = 10, multiplier = 3.0) {
  const n = candles.length;
  const result = new Array(n).fill(null);
  if (n < period + 2) return result;

  const atrValues = ATR.calculate({
    high: candles.map((c) => c.high),
    low: candles.map((c) => c.low),
    close: candles.map((c) => c.close),
    period,
  });

  const atrOffset = n - atrValues.length;
  let prevUpper = 0;
  let prevLower = 0;
  let prevTrend = 1;

  for (let i = atrOffset; i < n; i++) {
    const c = candles[i];
    const atr = atrValues[i - atrOffset] || c.close * 0.005;
    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + multiplier * atr;
    const basicLower = hl2 - multiplier * atr;

    const prevClose = i > 0 ? candles[i - 1].close : c.close;
    const finalUpper =
      i === atrOffset || basicUpper < prevUpper || prevClose > prevUpper ? basicUpper : prevUpper;
    const finalLower =
      i === atrOffset || basicLower > prevLower || prevClose < prevLower ? basicLower : prevLower;

    let trend = prevTrend;
    if (prevTrend === 1 && c.close < finalLower) {
      trend = -1;
    } else if (prevTrend === -1 && c.close > finalUpper) {
      trend = 1;
    }

    const value = trend === 1 ? finalLower : finalUpper;
    result[i] = {
      value: Number(value.toFixed(2)),
      direction: trend, // 1 = Bullish, -1 = Bearish
    };

    prevUpper = finalUpper;
    prevLower = finalLower;
    prevTrend = trend;
  }

  return result;
}

function computeVwap(candles) {
  const result = new Array(candles.length).fill(null);
  let cumPV = 0;
  let cumVol = 0;
  let lastDay = '';

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const dayKey = new Date(c.time * 1000).toISOString().slice(0, 10);
    if (dayKey !== lastDay) {
      cumPV = 0;
      cumVol = 0;
      lastDay = dayKey;
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = Math.max(1, c.volume || 100);
    cumPV += typical * vol;
    cumVol += vol;
    result[i] = Number((cumPV / cumVol).toFixed(2));
  }
  return result;
}

function alignSeries(totalLen, values) {
  const out = new Array(totalLen).fill(null);
  const offset = totalLen - values.length;
  for (let i = 0; i < values.length; i++) {
    out[i + offset] = values[i];
  }
  return out;
}

export function computeIndicators(candles, strategyConfig) {
  const p = strategyConfig.params;
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const n = candles.length;

  const emaFast = alignSeries(n, EMA.calculate({ period: Math.max(2, Number(p.emaFast)), values: closes }));
  const emaSlow = alignSeries(n, EMA.calculate({ period: Math.max(3, Number(p.emaSlow)), values: closes }));
  const emaTrend = alignSeries(n, EMA.calculate({ period: Math.max(5, Number(p.emaTrend)), values: closes }));
  const sma20 = alignSeries(n, SMA.calculate({ period: 20, values: closes }));
  const rsi = alignSeries(n, RSI.calculate({ period: Math.max(2, Number(p.rsiPeriod)), values: closes }));
  const macd = alignSeries(
    n,
    MACD.calculate({
      values: closes,
      fastPeriod: Math.max(2, Number(p.macdFast)),
      slowPeriod: Math.max(4, Number(p.macdSlow)),
      signalPeriod: Math.max(2, Number(p.macdSignal)),
      SimpleMAOscillator: false,
      SimpleMASignal: false,
    })
  );
  const bb = alignSeries(
    n,
    BollingerBands.calculate({
      period: Math.max(5, Number(p.bbPeriod)),
      values: closes,
      stdDev: Number(p.bbStdDev) || 2,
    })
  );
  const adx = alignSeries(
    n,
    ADX.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: Math.max(3, Number(p.adxPeriod)),
    })
  );
  const atr = alignSeries(
    n,
    ATR.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: Math.max(3, Number(p.atrPeriod)),
    })
  );

  const supertrend = computeSuperTrend(
    candles,
    Math.max(3, Number(p.superTrendPeriod)),
    Number(p.superTrendMultiplier) || 3
  );
  const vwap = computeVwap(candles);

  return {
    emaFast,
    emaSlow,
    emaTrend,
    sma20,
    rsi,
    macd,
    bb,
    adx,
    atr,
    supertrend,
    vwap,
  };
}

function readOperand(key, idx, candles, ind, numVal) {
  switch (key) {
    case 'PRICE':
      return candles[idx]?.close ?? null;
    case 'EMA_FAST':
      return ind.emaFast[idx];
    case 'EMA_SLOW':
      return ind.emaSlow[idx];
    case 'EMA_TREND':
      return ind.emaTrend[idx];
    case 'VWAP':
      return ind.vwap[idx];
    case 'RSI':
      return ind.rsi[idx];
    case 'MACD_HIST':
      return ind.macd[idx]?.histogram ?? null;
    case 'SUPERTREND_DIR':
      return ind.supertrend[idx]?.direction ?? null;
    case 'ADX':
      return ind.adx[idx]?.adx ?? null;
    case 'BB_UPPER':
      return ind.bb[idx]?.upper ?? null;
    case 'BB_LOWER':
      return ind.bb[idx]?.lower ?? null;
    case 'NUMBER':
      return Number(numVal);
    default:
      return null;
  }
}

function evalRule(rule, idx, candles, ind) {
  if (idx < 1) return false;
  const lNow = readOperand(rule.left, idx, candles, ind, rule.value);
  const rNow = readOperand(rule.right, idx, candles, ind, rule.value);
  const lPrev = readOperand(rule.left, idx - 1, candles, ind, rule.value);
  const rPrev = readOperand(rule.right, idx - 1, candles, ind, rule.value);
  if (lNow == null || rNow == null) return false;

  switch (rule.op) {
    case '>':
      return lNow > rNow;
    case '<':
      return lNow < rNow;
    case 'cross_above':
      return lPrev != null && rPrev != null && lPrev <= rPrev && lNow > rNow;
    case 'cross_below':
      return lPrev != null && rPrev != null && lPrev >= rPrev && lNow < rNow;
    default:
      return false;
  }
}

export function evaluateSignalAt(idx, candles, ind, strategyConfig) {
  const c = candles[idx];
  const prevC = candles[Math.max(0, idx - 1)];
  const p = strategyConfig.params;
  const f = strategyConfig.filters;

  const emaF = ind.emaFast[idx];
  const emaS = ind.emaSlow[idx];
  const emaT = ind.emaTrend[idx];
  const emaFPrev = ind.emaFast[Math.max(0, idx - 1)];
  const emaSPrev = ind.emaSlow[Math.max(0, idx - 1)];
  const rsiVal = ind.rsi[idx];
  const macdVal = ind.macd[idx];
  const macdPrev = ind.macd[Math.max(0, idx - 1)];
  const bbVal = ind.bb[idx];
  const stVal = ind.supertrend[idx];
  const stPrev = ind.supertrend[Math.max(0, idx - 1)];
  const adxVal = ind.adx[idx]?.adx ?? 20;
  const atrVal = ind.atr[idx] ?? c.close * 0.004;
  const vwapVal = ind.vwap[idx];

  let bullScore = 0;
  let bearScore = 0;
  const bullReasons = [];
  const bearReasons = [];
  const neutralNotes = [];

  // 1. EMA Trend & Crossover
  if (emaF != null && emaS != null) {
    const crossedUp = emaFPrev != null && emaSPrev != null && emaFPrev <= emaSPrev && emaF > emaS;
    const crossedDown = emaFPrev != null && emaSPrev != null && emaFPrev >= emaSPrev && emaF < emaS;
    if (crossedUp) {
      bullScore += 32;
      bullReasons.push(`EMA(${p.emaFast}) crossed above EMA(${p.emaSlow})`);
    } else if (emaF > emaS) {
      bullScore += 18;
      bullReasons.push(`EMA(${p.emaFast}) > EMA(${p.emaSlow}) bullish alignment`);
    }
    if (crossedDown) {
      bearScore += 32;
      bearReasons.push(`EMA(${p.emaFast}) crossed below EMA(${p.emaSlow})`);
    } else if (emaF < emaS) {
      bearScore += 18;
      bearReasons.push(`EMA(${p.emaFast}) < EMA(${p.emaSlow}) bearish alignment`);
    }
  }

  // 2. SuperTrend
  if (stVal != null) {
    const flippedBull = stPrev && stPrev.direction === -1 && stVal.direction === 1;
    const flippedBear = stPrev && stPrev.direction === 1 && stVal.direction === -1;
    if (flippedBull) {
      bullScore += 35;
      bullReasons.push(`SuperTrend(${p.superTrendPeriod},${p.superTrendMultiplier}) flipped BULLISH`);
    } else if (stVal.direction === 1) {
      bullScore += 22;
      bullReasons.push(`SuperTrend is BULLISH (support ₹${stVal.value})`);
    }
    if (flippedBear) {
      bearScore += 35;
      bearReasons.push(`SuperTrend(${p.superTrendPeriod},${p.superTrendMultiplier}) flipped BEARISH`);
    } else if (stVal.direction === -1) {
      bearScore += 22;
      bearReasons.push(`SuperTrend is BEARISH (resistance ₹${stVal.value})`);
    }
  }

  // 3. RSI
  if (rsiVal != null) {
    if (rsiVal > 53 && rsiVal < p.rsiOverbought) {
      bullScore += 14;
      bullReasons.push(`RSI(${p.rsiPeriod}) at ${rsiVal.toFixed(1)} shows healthy bullish momentum`);
    } else if (rsiVal >= p.rsiOverbought) {
      bearScore += 10;
      bearReasons.push(`RSI(${p.rsiPeriod}) overbought (${rsiVal.toFixed(1)} >= ${p.rsiOverbought})`);
    } else if (rsiVal < 47 && rsiVal > p.rsiOversold) {
      bearScore += 14;
      bearReasons.push(`RSI(${p.rsiPeriod}) at ${rsiVal.toFixed(1)} shows bearish momentum`);
    } else if (rsiVal <= p.rsiOversold) {
      bullScore += 10;
      bullReasons.push(`RSI(${p.rsiPeriod}) oversold (${rsiVal.toFixed(1)} <= ${p.rsiOversold})`);
    }
  }

  // 4. MACD
  if (macdVal?.histogram != null) {
    if (macdVal.histogram > 0 && (macdPrev?.histogram ?? 0) <= 0) {
      bullScore += 20;
      bullReasons.push('MACD histogram turned positive');
    } else if (macdVal.histogram > 0) {
      bullScore += 10;
    }
    if (macdVal.histogram < 0 && (macdPrev?.histogram ?? 0) >= 0) {
      bearScore += 20;
      bearReasons.push('MACD histogram turned negative');
    } else if (macdVal.histogram < 0) {
      bearScore += 10;
    }
  }

  // 5. VWAP Filter
  if (vwapVal != null) {
    if (c.close > vwapVal) {
      bullScore += f.useVwapFilter ? 14 : 8;
      if (prevC.close <= vwapVal) bullReasons.push(`Price broke above VWAP (₹${vwapVal})`);
    } else {
      bearScore += f.useVwapFilter ? 14 : 8;
      if (prevC.close >= vwapVal) bearReasons.push(`Price broke below VWAP (₹${vwapVal})`);
    }
  }

  // 6. Bollinger Bands breakout/reversion
  if (bbVal) {
    if (c.close > bbVal.middle && c.close < bbVal.upper) bullScore += 6;
    if (c.close < bbVal.middle && c.close > bbVal.lower) bearScore += 6;
  }

  // Strategy-specific decision logic
  let action = 'HOLD';
  let confidence = 40;

  if (strategyConfig.id === 'custom' && strategyConfig.customRules?.length > 0) {
    const buyRules = strategyConfig.customRules.filter((r) => r.side === 'BUY');
    const sellRules = strategyConfig.customRules.filter((r) => r.side === 'SELL');
    const buyMatch = buyRules.length > 0 && buyRules.every((r) => evalRule(r, idx, candles, ind));
    const sellMatch = sellRules.length > 0 && sellRules.every((r) => evalRule(r, idx, candles, ind));

    if (buyMatch && !sellMatch) {
      action = 'BUY';
      confidence = Math.min(95, 62 + Math.round(bullScore * 0.35));
      bullReasons.unshift('Custom BUY rule conditions satisfied');
    } else if (sellMatch && !buyMatch) {
      action = 'SELL';
      confidence = Math.min(95, 62 + Math.round(bearScore * 0.35));
      bearReasons.unshift('Custom SELL rule conditions satisfied');
    } else {
      confidence = 42;
    }
  } else {
    // Apply optional filters
    let bullBlocked = false;
    let bearBlocked = false;

    if (f.useVwapFilter && vwapVal != null) {
      if (c.close < vwapVal) bullBlocked = true;
      if (c.close > vwapVal) bearBlocked = true;
    }
    if (f.useAdxFilter && adxVal < p.adxThreshold) {
      bullBlocked = true;
      bearBlocked = true;
      neutralNotes.push(`ADX(${adxVal.toFixed(1)}) < ${p.adxThreshold} — Weak trend filter active`);
    }
    if (f.useRsiFilter && rsiVal != null) {
      if (rsiVal >= p.rsiOverbought) bullBlocked = true;
      if (rsiVal <= p.rsiOversold) bearBlocked = true;
    }
    if (f.useEmaTrendFilter && emaT != null) {
      if (c.close < emaT) bullBlocked = true;
      if (c.close > emaT) bearBlocked = true;
    }

    const diff = bullScore - bearScore;
    if (diff >= 18 && bullScore >= 46 && !bullBlocked) {
      action = 'BUY';
      confidence = Math.min(96, Math.round(48 + diff * 0.65));
    } else if (-diff >= 18 && bearScore >= 46 && !bearBlocked) {
      action = 'SELL';
      confidence = Math.min(96, Math.round(48 + -diff * 0.65));
    } else {
      action = 'HOLD';
      confidence = Math.min(51, Math.max(25, Math.round(35 + Math.abs(diff) * 0.3)));
    }
  }

  const reasons =
    action === 'BUY'
      ? bullReasons
      : action === 'SELL'
      ? bearReasons
      : [...neutralNotes, ...bullReasons.slice(0, 2), ...bearReasons.slice(0, 2)];

  return {
    action,
    confidence,
    bullScore,
    bearScore,
    reasons: reasons.slice(0, 5),
    indicators: {
      price: c.close,
      emaFast: emaF != null ? Number(emaF.toFixed(2)) : null,
      emaSlow: emaS != null ? Number(emaS.toFixed(2)) : null,
      emaTrend: emaT != null ? Number(emaT.toFixed(2)) : null,
      rsi: rsiVal != null ? Number(rsiVal.toFixed(2)) : null,
      macd: macdVal?.MACD != null ? Number(macdVal.MACD.toFixed(2)) : null,
      macdSignal: macdVal?.signal != null ? Number(macdVal.signal.toFixed(2)) : null,
      macdHist: macdVal?.histogram != null ? Number(macdVal.histogram.toFixed(2)) : null,
      supertrend: stVal?.value ?? null,
      supertrendDir: stVal?.direction ?? null,
      vwap: vwapVal,
      adx: adxVal != null ? Number(adxVal.toFixed(2)) : null,
      atr: atrVal != null ? Number(atrVal.toFixed(2)) : null,
      bbUpper: bbVal?.upper != null ? Number(bbVal.upper.toFixed(2)) : null,
      bbLower: bbVal?.lower != null ? Number(bbVal.lower.toFixed(2)) : null,
    },
  };
}

export function analyzeSeries(candles, strategyConfig) {
  const ind = computeIndicators(candles, strategyConfig);
  const markers = [];
  let prevAction = 'HOLD';

  const startIdx = Math.min(35, Math.max(5, Math.floor(candles.length * 0.2)));
  for (let i = startIdx; i < candles.length; i++) {
    const res = evaluateSignalAt(i, candles, ind, strategyConfig);
    if (res.action !== 'HOLD' && res.action !== prevAction) {
      markers.push({
        time: candles[i].time,
        position: res.action === 'BUY' ? 'belowBar' : 'aboveBar',
        color: res.action === 'BUY' ? '#10b981' : '#ef4444',
        shape: res.action === 'BUY' ? 'arrowUp' : 'arrowDown',
        text: `${res.action} (${res.confidence}%)`,
        action: res.action,
        price: candles[i].close,
        confidence: res.confidence,
      });
      prevAction = res.action;
    } else if (res.action === 'HOLD') {
      prevAction = 'HOLD';
    }
  }

  const latest = evaluateSignalAt(candles.length - 1, candles, ind, strategyConfig);
  return {
    latest,
    markers,
    overlays: candles.map((c, i) => ({
      time: c.time,
      emaFast: ind.emaFast[i] ? Number(ind.emaFast[i].toFixed(2)) : null,
      emaSlow: ind.emaSlow[i] ? Number(ind.emaSlow[i].toFixed(2)) : null,
      emaTrend: ind.emaTrend[i] ? Number(ind.emaTrend[i].toFixed(2)) : null,
      vwap: ind.vwap[i],
      supertrend: ind.supertrend[i]?.value ?? null,
      supertrendDir: ind.supertrend[i]?.direction ?? null,
      bbUpper: ind.bb[i]?.upper ? Number(ind.bb[i].upper.toFixed(2)) : null,
      bbLower: ind.bb[i]?.lower ? Number(ind.bb[i].lower.toFixed(2)) : null,
      rsi: ind.rsi[i] ? Number(ind.rsi[i].toFixed(2)) : null,
      macdHist: ind.macd[i]?.histogram ? Number(ind.macd[i].histogram.toFixed(2)) : null,
    })),
  };
}

/**
 * Historical Backtester for immediate strategy validation before enabling Auto-Trade
 */
export function runBacktest(candles, strategyConfig, lotSize = 1, initialCapital = 1000000) {
  const ind = computeIndicators(candles, strategyConfig);
  const risk = strategyConfig.risk;
  let equity = initialCapital;
  let peakEquity = initialCapital;
  let maxDrawdown = 0;
  let position = null;
  const trades = [];
  const startIdx = Math.min(35, Math.max(5, Math.floor(candles.length * 0.2)));

  for (let i = startIdx; i < candles.length; i++) {
    const bar = candles[i];
    const sig = evaluateSignalAt(i, candles, ind, strategyConfig);
    const atr = sig.indicators.atr || bar.close * 0.005;

    if (position) {
      // Check Trailing SL & SL/TP
      if (position.side === 'BUY') {
        position.highest = Math.max(position.highest, bar.high);
        const trailSl = position.highest * (1 - risk.trailingSlPct / 100);
        position.sl = Math.max(position.sl, trailSl);
        if (bar.low <= position.sl || bar.high >= position.tp || sig.action === 'SELL') {
          const exitPrice =
            bar.low <= position.sl ? position.sl : bar.high >= position.tp ? position.tp : bar.close;
          const pnl = (exitPrice - position.entry) * position.qty - 45;
          equity += pnl;
          trades.push({
            side: 'BUY',
            entryTime: position.entryTime,
            exitTime: bar.time,
            entry: Number(position.entry.toFixed(2)),
            exit: Number(exitPrice.toFixed(2)),
            pnl: Number(pnl.toFixed(2)),
            reason: bar.low <= position.sl ? 'SL/TSL' : bar.high >= position.tp ? 'TARGET' : 'SIGNAL_FLIP',
          });
          position = null;
        }
      } else {
        position.lowest = Math.min(position.lowest, bar.low);
        const trailSl = position.lowest * (1 + risk.trailingSlPct / 100);
        position.sl = Math.min(position.sl, trailSl);
        if (bar.high >= position.sl || bar.low <= position.tp || sig.action === 'BUY') {
          const exitPrice =
            bar.high >= position.sl ? position.sl : bar.low <= position.tp ? position.tp : bar.close;
          const pnl = (position.entry - exitPrice) * position.qty - 45;
          equity += pnl;
          trades.push({
            side: 'SELL',
            entryTime: position.entryTime,
            exitTime: bar.time,
            entry: Number(position.entry.toFixed(2)),
            exit: Number(exitPrice.toFixed(2)),
            pnl: Number(pnl.toFixed(2)),
            reason: bar.high >= position.sl ? 'SL/TSL' : bar.low <= position.tp ? 'TARGET' : 'SIGNAL_FLIP',
          });
          position = null;
        }
      }
      peakEquity = Math.max(peakEquity, equity);
      const dd = ((peakEquity - equity) / peakEquity) * 100;
      maxDrawdown = Math.max(maxDrawdown, dd);
    }

    if (!position && (sig.action === 'BUY' || sig.action === 'SELL')) {
      const qty = Math.max(1, lotSize * (risk.lotMultiplier || 1));
      const slDist = risk.useAtrSlTp
        ? atr * (risk.atrSlMult || 1.5)
        : bar.close * (risk.stopLossPct / 100);
      const tpDist = risk.useAtrSlTp
        ? atr * (risk.atrTpMult || 3.0)
        : bar.close * (risk.targetPct / 100);

      position = {
        side: sig.action,
        entry: bar.close,
        entryTime: bar.time,
        qty,
        highest: bar.close,
        lowest: bar.close,
        sl: sig.action === 'BUY' ? bar.close - slDist : bar.close + slDist,
        tp: sig.action === 'BUY' ? bar.close + tpDist : bar.close - tpDist,
      };
    }
  }

  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));

  return {
    totalTrades: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRate: trades.length ? Number(((wins.length / trades.length) * 100).toFixed(1)) : 0,
    netPnl: Number((equity - initialCapital).toFixed(2)),
    returnPct: Number((((equity - initialCapital) / initialCapital) * 100).toFixed(2)),
    profitFactor: grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 9.99 : 0,
    maxDrawdownPct: Number(maxDrawdown.toFixed(2)),
    recentTrades: trades.slice(-15).reverse(),
  };
}
