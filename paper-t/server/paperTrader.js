import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INSTRUMENTS, getNextExpiryInfo } from './instruments.js';
import { calculateBlackScholes } from './optionsEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'portfolio.json');

export class PaperTrader {
  constructor() {
    this.state = {
      initialCapital: 5000, // ₹10,00,000
      cash: 5000,
      realizedPnl: 0,
      totalCharges: 0,
      simulateCharges: true,
      autoTradeEnabled: false,
      autoTradeSymbols: ['NIFTY', 'SENSEX', 'CRUDEOIL', 'GOLD'],
      minAutoConfidence: 58,
      positions: [],
      trades: [],
      signalsLog: [],
      equityHistory: [{ time: Math.floor(Date.now() / 1000), equity: 5000 }],
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        this.state = { ...this.state, ...parsed };
      }
    } catch {
      // Ignore corrupt state file
    }
  }

  save() {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2));
    } catch {
      // Ignore disk error
    }
  }

  reset(initialCapital = 5000) {
    this.state = {
      initialCapital: Number(initialCapital) || 5000,
      cash: Number(initialCapital) || 5000,
      realizedPnl: 0,
      totalCharges: 0,
      simulateCharges: this.state.simulateCharges,
      autoTradeEnabled: false,
      autoTradeSymbols: this.state.autoTradeSymbols,
      minAutoConfidence: this.state.minAutoConfidence,
      positions: [],
      trades: [],
      signalsLog: [],
      equityHistory: [{ time: Math.floor(Date.now() / 1000), equity: Number(initialCapital) || 3000 }],
    };
    this.save();
    return this.getPortfolioSummary();
  }

  calculateOrderCharges(turnover, isOption = true, isSell = false) {
    if (!this.state.simulateCharges) return 0;
    const brokerage = 5; // Flat ₹5 per order
    const stt = isSell ? turnover * (isOption ? 0.000625 : 0.000125) : 0;
    const exchangeTxn = turnover * (isOption ? 0.0005 : 0.00002);
    const sebi = turnover * 0.000002;
    const stamp = !isSell ? turnover * 0.00003 : 0;
    const gst = (brokerage + exchangeTxn + sebi) * 0.18;
    return Number((brokerage + stt + exchangeTxn + sebi + stamp + gst).toFixed(2));
  }

  /**
   * Place a paper order (Options CE/PE or Futures/Spot)
   */
  openPosition({
    symbol,
    instrumentType = 'OPTION', // 'OPTION' | 'FUTURES'
    optionType = 'CE', // 'CE' | 'PE'
    strike = null,
    side = 'BUY', // 'BUY' | 'SELL' (for options we mostly BUY CE or BUY PE)
    lots = 1,
    entryPrice,
    stopLoss = null,
    target = null,
    trailingSlPct = 12,
    iv = 16,
    expiryLabel = '',
    reason = 'Manual Order',
    auto = false,
  }) {
    const inst = INSTRUMENTS[symbol];
    if (!inst) throw new Error(`Unknown instrument: ${symbol}`);
    const qty = Math.max(1, Number(lots)) * inst.lotSize;
    const price = Number(entryPrice);
    if (!price || price <= 0) throw new Error('Invalid entry price');

    const turnover = price * qty;
    // For option buying, margin = full premium; for futures, ~14% SPAN+Exposure margin
    const marginRequired = instrumentType === 'OPTION' ? turnover : turnover * 0.14;
    const entryCharges = this.calculateOrderCharges(turnover, instrumentType === 'OPTION', false);

    if (marginRequired + entryCharges > this.state.cash) {
      throw new Error(
        `Insufficient virtual cash: need ₹${(marginRequired + entryCharges).toFixed(0)}, available ₹${this.state.cash.toFixed(0)}`
      );
    }

    this.state.cash = Number((this.state.cash - marginRequired - entryCharges).toFixed(2));
    this.state.totalCharges = Number((this.state.totalCharges + entryCharges).toFixed(2));

    const contractName =
      instrumentType === 'OPTION' ? `${symbol} ${strike} ${optionType}` : `${symbol} FUT`;

    const position = {
      id: `POS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol,
      exchange: inst.exchange,
      contractName,
      instrumentType,
      optionType: instrumentType === 'OPTION' ? optionType : null,
      strike: instrumentType === 'OPTION' ? Number(strike) : null,
      expiryLabel: expiryLabel || getNextExpiryInfo(inst).expiryLabel,
      side,
      lots: Number(lots),
      lotSize: inst.lotSize,
      qty,
      entryPrice: Number(price.toFixed(2)),
      ltp: Number(price.toFixed(2)),
      highestLtp: Number(price.toFixed(2)),
      lowestLtp: Number(price.toFixed(2)),
      marginBlocked: Number(marginRequired.toFixed(2)),
      stopLoss: stopLoss != null ? Number(Number(stopLoss).toFixed(2)) : null,
      target: target != null ? Number(Number(target).toFixed(2)) : null,
      trailingSlPct: Number(trailingSlPct) || 0,
      iv: Number(iv) || inst.baseVolatility * 100,
      unrealizedPnl: 0,
      unrealizedPct: 0,
      entryCharges,
      reason,
      auto,
      openedAt: new Date().toISOString(),
    };

    this.state.positions.unshift(position);
    this.state.signalsLog.unshift({
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      time: new Date().toISOString(),
      symbol,
      type: auto ? 'AUTO_ENTRY' : 'MANUAL_ENTRY',
      message: `${auto ? '[AUTO] ' : ''}Bought ${qty} qty (${lots} lot) ${contractName} @ ₹${price.toFixed(2)} — ${reason}`,
    });
    if (this.state.signalsLog.length > 80) this.state.signalsLog.pop();

    this.save();
    return position;
  }

  closePosition(positionId, exitPrice = null, exitReason = 'Manual Exit') {
    const idx = this.state.positions.findIndex((p) => p.id === positionId);
    if (idx === -1) throw new Error('Position not found');
    const pos = this.state.positions[idx];
    const finalExit = Number((exitPrice ?? pos.ltp).toFixed(2));
    const exitTurnover = finalExit * pos.qty;
    const exitCharges = this.calculateOrderCharges(exitTurnover, pos.instrumentType === 'OPTION', true);

    const grossPnl =
      pos.side === 'BUY'
        ? (finalExit - pos.entryPrice) * pos.qty
        : (pos.entryPrice - finalExit) * pos.qty;

    const totalTradeCharges = Number((pos.entryCharges + exitCharges).toFixed(2));
    const netPnl = Number((grossPnl - totalTradeCharges).toFixed(2));

    // Release margin + realized P&L (note entryCharges was already deducted from cash on open)
    this.state.cash = Number((this.state.cash + pos.marginBlocked + grossPnl - exitCharges).toFixed(2));
    this.state.realizedPnl = Number((this.state.realizedPnl + netPnl).toFixed(2));
    this.state.totalCharges = Number((this.state.totalCharges + exitCharges).toFixed(2));

    const trade = {
      id: `TRD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      symbol: pos.symbol,
      exchange: pos.exchange,
      contractName: pos.contractName,
      instrumentType: pos.instrumentType,
      optionType: pos.optionType,
      strike: pos.strike,
      side: pos.side,
      qty: pos.qty,
      lots: pos.lots,
      entryPrice: pos.entryPrice,
      exitPrice: finalExit,
      grossPnl: Number(grossPnl.toFixed(2)),
      charges: totalTradeCharges,
      netPnl,
      returnPct: Number(((grossPnl / pos.marginBlocked) * 100).toFixed(2)),
      entryReason: pos.reason,
      exitReason,
      auto: pos.auto,
      openedAt: pos.openedAt,
      closedAt: new Date().toISOString(),
    };

    this.state.positions.splice(idx, 1);
    this.state.trades.unshift(trade);
    if (this.state.trades.length > 200) this.state.trades.pop();

    this.state.signalsLog.unshift({
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      time: new Date().toISOString(),
      symbol: pos.symbol,
      type: netPnl >= 0 ? 'EXIT_PROFIT' : 'EXIT_LOSS',
      message: `Sold ${pos.contractName} @ ₹${finalExit.toFixed(2)} | Net P&L: ${netPnl >= 0 ? '+' : ''}₹${netPnl.toFixed(2)} (${exitReason})`,
    });
    if (this.state.signalsLog.length > 80) this.state.signalsLog.pop();

    const summary = this.getPortfolioSummary();
    this.state.equityHistory.push({
      time: Math.floor(Date.now() / 1000),
      equity: summary.totalEquity,
    });
    if (this.state.equityHistory.length > 200) this.state.equityHistory.shift();

    this.save();
    return trade;
  }

  modifyPosition(positionId, { stopLoss, target, trailingSlPct }) {
    const pos = this.state.positions.find((p) => p.id === positionId);
    if (!pos) throw new Error('Position not found');
    if (stopLoss !== undefined) pos.stopLoss = stopLoss === null ? null : Number(Number(stopLoss).toFixed(2));
    if (target !== undefined) pos.target = target === null ? null : Number(Number(target).toFixed(2));
    if (trailingSlPct !== undefined) pos.trailingSlPct = Number(trailingSlPct);
    this.save();
    return pos;
  }

  /**
   * Updates all open positions with live spot/option prices, updates Trailing Stop-Loss,
   * and auto-executes exits when SL, Target, or Signal Reversal occurs.
   */
  processTickAndAutoTrade(symbol, spotPrice, signalInfo, optionRecommendation, optionChain, strategyConfig) {
    const inst = INSTRUMENTS[symbol];
    if (!inst) return [];
    const closedTrades = [];
    const expiry = getNextExpiryInfo(inst);

    // 1. Update open positions for this symbol & check auto-exit conditions
    const positionsForSymbol = this.state.positions.filter((p) => p.symbol === symbol);
    for (const pos of positionsForSymbol) {
      let currentLtp = spotPrice;
      if (pos.instrumentType === 'OPTION') {
        const chainRow = optionChain?.rows?.find((r) => r.strike === pos.strike);
        if (chainRow && chainRow[pos.optionType]) {
          currentLtp = chainRow[pos.optionType].ltp;
        } else {
          const bs = calculateBlackScholes(
            spotPrice,
            pos.strike,
            expiry.yearsToExpiry,
            0.068,
            (pos.iv || 16) / 100,
            pos.optionType
          );
          currentLtp = bs.price;
        }
      }

      pos.ltp = Number(currentLtp.toFixed(2));
      pos.highestLtp = Math.max(pos.highestLtp || pos.ltp, pos.ltp);
      pos.lowestLtp = Math.min(pos.lowestLtp || pos.ltp, pos.ltp);

      const pnl =
        pos.side === 'BUY'
          ? (pos.ltp - pos.entryPrice) * pos.qty
          : (pos.entryPrice - pos.ltp) * pos.qty;
      pos.unrealizedPnl = Number(pnl.toFixed(2));
      pos.unrealizedPct = Number(((pnl / pos.marginBlocked) * 100).toFixed(2));

      // Trailing SL update
      if (pos.trailingSlPct > 0 && pos.side === 'BUY') {
        const profitPct = ((pos.ltp - pos.entryPrice) / pos.entryPrice) * 100;
        if (profitPct > pos.trailingSlPct * 0.5) {
          const trailed = Number((pos.highestLtp * (1 - pos.trailingSlPct / 100)).toFixed(2));
          if (pos.stopLoss == null || trailed > pos.stopLoss) {
            pos.stopLoss = trailed;
          }
        }
      } else if (pos.trailingSlPct > 0 && pos.side === 'SELL') {
        const profitPct = ((pos.entryPrice - pos.ltp) / pos.entryPrice) * 100;
        if (profitPct > pos.trailingSlPct * 0.5) {
          const trailed = Number((pos.lowestLtp * (1 + pos.trailingSlPct / 100)).toFixed(2));
          if (pos.stopLoss == null || trailed < pos.stopLoss) {
            pos.stopLoss = trailed;
          }
        }
      }

      // Check Auto-Exit triggers (only auto-exit if SL/TP hit OR if auto-trade signal flips)
      let exitReason = null;
      if (pos.side === 'BUY') {
        if (pos.target != null && pos.ltp >= pos.target) exitReason = 'Target Hit';
        else if (pos.stopLoss != null && pos.ltp <= pos.stopLoss) exitReason = 'Stop-Loss / Trailing SL Hit';
      } else {
        if (pos.target != null && pos.ltp <= pos.target) exitReason = 'Target Hit';
        else if (pos.stopLoss != null && pos.ltp >= pos.stopLoss) exitReason = 'Stop-Loss / Trailing SL Hit';
      }

      // Signal Reversal Exit for automated positions
      if (!exitReason && pos.auto && this.state.autoTradeEnabled && signalInfo.confidence >= this.state.minAutoConfidence) {
        if (pos.instrumentType === 'OPTION') {
          if (pos.optionType === 'CE' && signalInfo.action === 'SELL') {
            exitReason = `Strategy Flipped Bearish (${signalInfo.confidence}%)`;
          } else if (pos.optionType === 'PE' && signalInfo.action === 'BUY') {
            exitReason = `Strategy Flipped Bullish (${signalInfo.confidence}%)`;
          }
        } else {
          if (pos.side === 'BUY' && signalInfo.action === 'SELL') exitReason = 'Strategy Flipped SELL';
          if (pos.side === 'SELL' && signalInfo.action === 'BUY') exitReason = 'Strategy Flipped BUY';
        }
      }

      if (exitReason) {
        closedTrades.push(this.closePosition(pos.id, pos.ltp, exitReason));
      }
    }

    // 2. Check Auto-Entry
    if (
      this.state.autoTradeEnabled &&
      this.state.autoTradeSymbols.includes(symbol) &&
      (signalInfo.action === 'BUY' || signalInfo.action === 'SELL') &&
      signalInfo.confidence >= this.state.minAutoConfidence
    ) {
      const maxPos = strategyConfig.risk?.maxOpenPositions || 4;
      const existingSameSymbol = this.state.positions.some((p) => p.symbol === symbol);

      if (!existingSameSymbol && this.state.positions.length < maxPos) {
        const tradeMode = strategyConfig.risk?.tradeMode || 'OPTIONS';
        const summary = this.getPortfolioSummary();
        const budget = (summary.totalEquity * (strategyConfig.risk?.capitalPerTradePct || 15)) / 100;

        try {
          if (tradeMode === 'OPTIONS' && optionRecommendation?.side) {
            const costPerLot = optionRecommendation.entryPrice * inst.lotSize;
            const lots = Math.max(
              1,
              Math.min(strategyConfig.risk?.lotMultiplier || 1, Math.floor(budget / Math.max(1, costPerLot)) || 1)
            );
            if (costPerLot * lots <= this.state.cash) {
              this.openPosition({
                symbol,
                instrumentType: 'OPTION',
                optionType: optionRecommendation.side,
                strike: optionRecommendation.strike,
                side: 'BUY',
                lots,
                entryPrice: optionRecommendation.entryPrice,
                stopLoss: optionRecommendation.stopLoss,
                target: optionRecommendation.target1,
                trailingSlPct: 12,
                iv: optionRecommendation.greeks?.iv || 16,
                expiryLabel: optionRecommendation.expiryLabel,
                reason: `AUTO ${signalInfo.action} (${signalInfo.confidence}%): ${signalInfo.reasons[0] || 'Indicator Confluence'}`,
                auto: true,
              });
            }
          } else if (tradeMode !== 'OPTIONS') {
            const marginPerLot = spotPrice * inst.lotSize * 0.14;
            const lots = Math.max(1, Math.min(strategyConfig.risk?.lotMultiplier || 1, Math.floor(budget / marginPerLot) || 1));
            const slDist = spotPrice * ((strategyConfig.risk?.stopLossPct || 1) / 100);
            const tpDist = spotPrice * ((strategyConfig.risk?.targetPct || 2) / 100);
            if (marginPerLot * lots <= this.state.cash) {
              this.openPosition({
                symbol,
                instrumentType: 'FUTURES',
                side: signalInfo.action,
                lots,
                entryPrice: spotPrice,
                stopLoss: signalInfo.action === 'BUY' ? spotPrice - slDist : spotPrice + slDist,
                target: signalInfo.action === 'BUY' ? spotPrice + tpDist : spotPrice - tpDist,
                trailingSlPct: strategyConfig.risk?.trailingSlPct || 0.7,
                reason: `AUTO ${signalInfo.action} (${signalInfo.confidence}%): ${signalInfo.reasons[0] || 'Indicator Confluence'}`,
                auto: true,
              });
            }
          }
        } catch {
          // Skip auto-entry if insufficient cash
        }
      }
    }

    return closedTrades;
  }

  getPortfolioSummary() {
    const unrealizedPnl = this.state.positions.reduce((s, p) => s + (p.unrealizedPnl || 0), 0);
    const usedMargin = this.state.positions.reduce((s, p) => s + (p.marginBlocked || 0), 0);
    const totalEquity = Number((this.state.cash + usedMargin + unrealizedPnl).toFixed(2));
    const totalPnl = Number((totalEquity - this.state.initialCapital).toFixed(2));
    const wins = this.state.trades.filter((t) => t.netPnl > 0).length;
    const winRate = this.state.trades.length
      ? Number(((wins / this.state.trades.length) * 100).toFixed(1))
      : 0;

    return {
      initialCapital: this.state.initialCapital,
      cash: Number(this.state.cash.toFixed(2)),
      usedMargin: Number(usedMargin.toFixed(2)),
      unrealizedPnl: Number(unrealizedPnl.toFixed(2)),
      realizedPnl: Number(this.state.realizedPnl.toFixed(2)),
      totalPnl,
      totalPnlPct: Number(((totalPnl / this.state.initialCapital) * 100).toFixed(2)),
      totalEquity,
      totalCharges: Number(this.state.totalCharges.toFixed(2)),
      winRate,
      totalTrades: this.state.trades.length,
      simulateCharges: this.state.simulateCharges,
      autoTradeEnabled: this.state.autoTradeEnabled,
      autoTradeSymbols: this.state.autoTradeSymbols,
      minAutoConfidence: this.state.minAutoConfidence,
      positions: this.state.positions,
      trades: this.state.trades,
      signalsLog: this.state.signalsLog,
      equityHistory: this.state.equityHistory,
    };
  }
}
