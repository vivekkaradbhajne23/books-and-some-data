import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';

import { INSTRUMENTS, INSTRUMENT_LIST } from './instruments.js';
import { MarketDataService } from './marketData.js';
import { DEFAULT_STRATEGY_PRESETS, analyzeSeries, runBacktest } from './strategyEngine.js';
import { buildOptionChain, generateOptionRecommendation } from './optionsEngine.js';
import { PaperTrader } from './paperTrader.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '127.0.0.1';

const app = express();
app.use(cors());
app.use(express.json());

const marketData = new MarketDataService();
const paperTrader = new PaperTrader();

let activeSymbol = 'NIFTY';
let activeInterval = '5m';
let simulationMode = false; // Default to TRUE REAL-TIME live streaming (Yahoo WS + BSE Live + Fast HTTP)
let simTickMs = 1500;
let activeStrategy = structuredClone(DEFAULT_STRATEGY_PRESETS.supertrend_adx);

const STRATEGY_FILE = path.join(__dirname, 'data', 'strategy.json');
try {
  if (fs.existsSync(STRATEGY_FILE)) {
    const saved = JSON.parse(fs.readFileSync(STRATEGY_FILE, 'utf-8'));
    if (saved?.params) activeStrategy = saved;
  }
} catch {
  // Use default
}

function saveStrategy() {
  try {
    const dir = path.dirname(STRATEGY_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(STRATEGY_FILE, JSON.stringify(activeStrategy, null, 2));
  } catch {
    // Ignore
  }
}

async function computeSymbolSnapshot(symbol, interval = activeInterval, forceRefresh = false) {
  const inst = INSTRUMENTS[symbol];
  if (!inst) throw new Error(`Unknown instrument: ${symbol}`);
  const candles = await marketData.fetchCandles(symbol, interval, forceRefresh);
  const analysis = analyzeSeries(candles, activeStrategy);
  const quote = marketData.quotes.get(symbol);
  const spotPrice = quote?.price ?? candles[candles.length - 1].close;

  const nseLiveRows = !simulationMode ? await marketData.fetchNseOptionChain(symbol) : null;
  const signalBias = analysis.latest.action === 'BUY' ? 1 : analysis.latest.action === 'SELL' ? -1 : 0;
  const optionChain = buildOptionChain(inst, spotPrice, null, nseLiveRows, signalBias);
  const optionRecommendation = generateOptionRecommendation(
    inst,
    spotPrice,
    analysis.latest,
    optionChain
  );

  return {
    instrument: inst,
    quote,
    candles,
    analysis,
    optionChain,
    optionRecommendation,
  };
}

// REST Endpoints
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, simulationMode, usdInr: marketData.usdInr });
});

app.get('/api/bootstrap', async (req, res) => {
  try {
    const symbol = INSTRUMENTS[req.query.symbol] ? req.query.symbol : activeSymbol;
    const interval = req.query.interval || activeInterval;
    activeSymbol = symbol;
    activeInterval = interval;

    const snapshot = await computeSymbolSnapshot(symbol, interval);
    const quotes = {};
    for (const inst of INSTRUMENT_LIST) {
      if (!marketData.quotes.has(inst.symbol)) {
        await marketData.fetchCandles(inst.symbol, interval);
      }
      quotes[inst.symbol] = marketData.quotes.get(inst.symbol);
    }

    res.json({
      instruments: INSTRUMENT_LIST,
      quotes,
      usdInr: marketData.usdInr,
      simulationMode,
      simTickMs,
      mcxCustomBasis: marketData.mcxCustomBasis,
      activeSymbol: symbol,
      activeInterval: interval,
      strategyPresets: Object.values(DEFAULT_STRATEGY_PRESETS),
      activeStrategy,
      portfolio: paperTrader.getPortfolioSummary(),
      ...snapshot,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/market/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const interval = req.query.interval || activeInterval;
    activeSymbol = symbol;
    activeInterval = interval;
    const snapshot = await computeSymbolSnapshot(symbol, interval, req.query.refresh === '1');
    res.json(snapshot);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/market/refresh', async (_req, res) => {
  try {
    await marketData.warmupAll(activeInterval);
    const snapshot = await computeSymbolSnapshot(activeSymbol, activeInterval, true);
    res.json({ ok: true, usdInr: marketData.usdInr, snapshot });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/market/impulse', async (req, res) => {
  try {
    const { symbol = activeSymbol, direction = 'BULL' } = req.body || {};
    const bias = direction === 'BULL' ? 0.0085 : -0.0085;
    for (let i = 0; i < 4; i++) {
      marketData.simulateTick(symbol, activeInterval, bias / 4);
    }
    const snapshot = await computeSymbolSnapshot(symbol, activeInterval);
    paperTrader.processTickAndAutoTrade(
      symbol,
      snapshot.quote.price,
      snapshot.analysis.latest,
      snapshot.optionRecommendation,
      snapshot.optionChain,
      activeStrategy
    );
    broadcastState(symbol);
    res.json({ ok: true, snapshot, portfolio: paperTrader.getPortfolioSummary() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/simulation', (req, res) => {
  const { enabled, tickMs, mcxCustomBasis } = req.body || {};
  let loopChanged = false;
  if (typeof enabled === 'boolean' && enabled !== simulationMode) {
    simulationMode = enabled;
    loopChanged = true;
  }
  if (typeof tickMs === 'number' && tickMs >= 400 && tickMs <= 10000) {
    simTickMs = tickMs;
    loopChanged = true;
  }
  if (loopChanged) restartLoop();
  if (typeof mcxCustomBasis === 'number' && mcxCustomBasis >= 0.9 && mcxCustomBasis <= 1.25) {
    marketData.mcxCustomBasis = mcxCustomBasis;
  }
  res.json({ simulationMode, simTickMs, mcxCustomBasis: marketData.mcxCustomBasis });
});

app.put('/api/strategy', async (req, res) => {
  try {
    const patch = req.body || {};
    activeStrategy = {
      ...activeStrategy,
      ...patch,
      params: { ...activeStrategy.params, ...(patch.params || {}) },
      filters: { ...activeStrategy.filters, ...(patch.filters || {}) },
      risk: { ...activeStrategy.risk, ...(patch.risk || {}) },
      customRules: patch.customRules ?? activeStrategy.customRules,
    };
    saveStrategy();
    const snapshot = await computeSymbolSnapshot(activeSymbol, activeInterval);
    res.json({ activeStrategy, snapshot });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/strategy/preset/:id', async (req, res) => {
  const preset = DEFAULT_STRATEGY_PRESETS[req.params.id];
  if (!preset) return res.status(404).json({ error: 'Preset not found' });
  activeStrategy = structuredClone(preset);
  saveStrategy();
  const snapshot = await computeSymbolSnapshot(activeSymbol, activeInterval);
  res.json({ activeStrategy, snapshot });
});

app.post('/api/backtest', async (req, res) => {
  try {
    const { symbol = activeSymbol, interval = activeInterval } = req.body || {};
    const inst = INSTRUMENTS[symbol];
    if (!inst) return res.status(404).json({ error: 'Unknown symbol' });
    const candles = await marketData.fetchCandles(symbol, interval);
    const result = runBacktest(candles, activeStrategy, inst.lotSize, paperTrader.state.initialCapital);
    res.json({ symbol, interval, result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/orders', (req, res) => {
  try {
    const position = paperTrader.openPosition(req.body);
    res.json({ ok: true, position, portfolio: paperTrader.getPortfolioSummary() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/positions/:id/close', (req, res) => {
  try {
    const trade = paperTrader.closePosition(req.params.id, req.body?.exitPrice, req.body?.reason || 'Manual Square-Off');
    res.json({ ok: true, trade, portfolio: paperTrader.getPortfolioSummary() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/positions/close-all', (_req, res) => {
  try {
    const ids = paperTrader.state.positions.map((p) => p.id);
    const closed = ids.map((id) => paperTrader.closePosition(id, null, 'Square-Off All'));
    res.json({ ok: true, closed, portfolio: paperTrader.getPortfolioSummary() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/positions/:id', (req, res) => {
  try {
    const pos = paperTrader.modifyPosition(req.params.id, req.body);
    res.json({ ok: true, position: pos, portfolio: paperTrader.getPortfolioSummary() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/autotrade', (req, res) => {
  const { enabled, symbols, minConfidence, simulateCharges } = req.body || {};
  if (typeof enabled === 'boolean') paperTrader.state.autoTradeEnabled = enabled;
  if (Array.isArray(symbols)) paperTrader.state.autoTradeSymbols = symbols;
  if (typeof minConfidence === 'number') paperTrader.state.minAutoConfidence = minConfidence;
  if (typeof simulateCharges === 'boolean') paperTrader.state.simulateCharges = simulateCharges;
  paperTrader.save();
  res.json({ portfolio: paperTrader.getPortfolioSummary() });
});

app.post('/api/portfolio/reset', (req, res) => {
  const portfolio = paperTrader.reset(req.body?.initialCapital || 1000000);
  res.json({ ok: true, portfolio });
});

// Serve built client if present
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'subscribe' && INSTRUMENTS[msg.symbol]) {
        activeSymbol = msg.symbol;
        if (msg.interval) activeInterval = msg.interval;
      }
    } catch {
      // Ignore malformed messages
    }
  });
});

async function broadcastState(targetSymbol = activeSymbol) {
  if (wss.clients.size === 0) return;
  try {
    const snapshot = await computeSymbolSnapshot(targetSymbol, activeInterval);
    const quotes = {};
    for (const inst of INSTRUMENT_LIST) {
      quotes[inst.symbol] = marketData.quotes.get(inst.symbol);
    }
    const payload = JSON.stringify({
      type: 'tick',
      symbol: targetSymbol,
      interval: activeInterval,
      simulationMode,
      usdInr: marketData.usdInr,
      quotes,
      latestBar: snapshot.candles[snapshot.candles.length - 1],
      latestOverlay: snapshot.analysis.overlays[snapshot.analysis.overlays.length - 1],
      latestSignal: snapshot.analysis.latest,
      markers: snapshot.analysis.markers,
      optionChain: snapshot.optionChain,
      optionRecommendation: snapshot.optionRecommendation,
      portfolio: paperTrader.getPortfolioSummary(),
    });
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(payload);
    }
  } catch {
    // Ignore transient tick errors
  }
}

let loopTimer = null;
let tickCount = 0;
let lastWsBroadcastAt = 0;

async function processSymbolState(sym) {
  if (!INSTRUMENTS[sym]) return;
  const candles = await marketData.fetchCandles(sym, activeInterval);
  const analysis = analyzeSeries(candles, activeStrategy);
  const quote = marketData.quotes.get(sym);
  const spot = quote?.price ?? candles[candles.length - 1].close;
  const inst = INSTRUMENTS[sym];
  const signalBias = analysis.latest.action === 'BUY' ? 1 : analysis.latest.action === 'SELL' ? -1 : 0;
  const chain = buildOptionChain(inst, spot, null, null, signalBias);
  const rec = generateOptionRecommendation(inst, spot, analysis.latest, chain);

  paperTrader.processTickAndAutoTrade(sym, spot, analysis.latest, rec, chain, activeStrategy);
}

marketData.setOnLiveTick(async (sym) => {
  if (simulationMode) return;
  try {
    await processSymbolState(sym);
    const now = Date.now();
    if (sym === activeSymbol && now - lastWsBroadcastAt > 350) {
      lastWsBroadcastAt = now;
      await broadcastState(activeSymbol);
    }
  } catch {
    // Ignore transient errors
  }
});

async function engineTick() {
  tickCount += 1;
  try {
    const watchSet = new Set([activeSymbol, ...paperTrader.state.autoTradeSymbols]);
    for (const pos of paperTrader.state.positions) {
      watchSet.add(pos.symbol);
    }
    const syms = [...watchSet].filter((s) => Boolean(INSTRUMENTS[s]));

    if (simulationMode) {
      for (const sym of syms) {
        marketData.simulateTick(sym, activeInterval);
        await processSymbolState(sym);
      }
    } else {
      // Real-time fast live quote polling every 2.5s (parallel) alongside Yahoo Live WebSocket
      await Promise.allSettled(syms.map((sym) => marketData.fetchFastLiveQuote(sym, activeInterval)));
      // Also keep remaining watchlist symbols fresh every 10s
      if (tickCount % 4 === 0) {
        await marketData.refreshUsdInr();
        const others = INSTRUMENT_LIST.map((i) => i.symbol).filter((s) => !watchSet.has(s));
        await Promise.allSettled(others.map((sym) => marketData.fetchFastLiveQuote(sym, activeInterval)));
      }
      for (const sym of syms) {
        await processSymbolState(sym);
      }
    }

    await broadcastState(activeSymbol);
  } catch {
    // Keep loop resilient
  }
}

function restartLoop() {
  if (loopTimer) clearInterval(loopTimer);
  loopTimer = setInterval(engineTick, simulationMode ? simTickMs : 2500);
}

server.listen(PORT, HOST, async () => {
  console.log(`BharatQuant Paper Trading Server running on http://localhost:${PORT}`);
  await marketData.startYahooLiveStream(() => activeInterval);
  await marketData.warmupAll(activeInterval);
  restartLoop();
});
