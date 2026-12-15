import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  CandlestickChart,
  Layers,
  RefreshCw,
  RotateCcw,
  Sliders,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  Candle,
  Instrument,
  OptionChain,
  OptionRecommendation,
  OverlayPoint,
  PortfolioSummary,
  Quote,
  SignalInfo,
  SignalMarker,
  StrategyConfig,
} from './types';
import { TradingChart } from './components/TradingChart';
import { OptionAdvisorPanel } from './components/OptionAdvisorPanel';
import { StrategyBuilderPanel } from './components/StrategyBuilderPanel';
import { PortfolioPanel } from './components/PortfolioPanel';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [usdInr, setUsdInr] = useState<number>(84.75);
  const [simulationMode, setSimulationMode] = useState<boolean>(false);
  const [activeSymbol, setActiveSymbol] = useState<string>('NIFTY');
  const [activeInterval, setActiveInterval] = useState<string>('5m');
  const [activeTab, setActiveTab] = useState<'terminal' | 'options' | 'strategy'>('terminal');

  const [candles, setCandles] = useState<Candle[]>([]);
  const [overlays, setOverlays] = useState<OverlayPoint[]>([]);
  const [markers, setMarkers] = useState<SignalMarker[]>([]);
  const [latestSignal, setLatestSignal] = useState<SignalInfo | null>(null);
  const [optionChain, setOptionChain] = useState<OptionChain | null>(null);
  const [recommendation, setRecommendation] = useState<OptionRecommendation | null>(null);

  const [presets, setPresets] = useState<StrategyConfig[]>([]);
  const [strategy, setStrategy] = useState<StrategyConfig | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioSummary | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeSymbolRef = useRef(activeSymbol);
  activeSymbolRef.current = activeSymbol;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const applySnapshot = (snap: any) => {
    if (!snap) return;
    if (snap.candles) setCandles(snap.candles);
    if (snap.analysis) {
      setOverlays(snap.analysis.overlays || []);
      setMarkers(snap.analysis.markers || []);
      setLatestSignal(snap.analysis.latest || null);
    }
    if (snap.optionChain) setOptionChain(snap.optionChain);
    if (snap.optionRecommendation) setRecommendation(snap.optionRecommendation);
    if (snap.quote) {
      setQuotes((prev) => ({ ...prev, [snap.quote.symbol]: snap.quote }));
    }
  };

  const fetchBootstrap = async () => {
    try {
      const res = await fetch(`/api/bootstrap?symbol=${activeSymbol}&interval=${activeInterval}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setInstruments(data.instruments);
      setQuotes(data.quotes);
      setUsdInr(data.usdInr);
      setSimulationMode(data.simulationMode);
      setPresets(data.strategyPresets);
      setStrategy(data.activeStrategy);
      setPortfolio(data.portfolio);
      applySnapshot(data);
      setErrorMsg(null);
    } catch (e: any) {
      setErrorMsg(e.message || 'Backend connection failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBootstrap();
  }, []);

  // WebSocket live tick connection
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'tick') {
          if (msg.quotes) setQuotes(msg.quotes);
          if (msg.usdInr) setUsdInr(msg.usdInr);
          if (msg.portfolio) setPortfolio(msg.portfolio);

          if (msg.symbol === activeSymbolRef.current) {
            if (msg.latestBar) {
              setCandles((prev) => {
                if (!prev.length) return prev;
                const last = prev[prev.length - 1];
                if (msg.latestBar.time === last.time) {
                  return [...prev.slice(0, -1), msg.latestBar];
                }
                if (msg.latestBar.time > last.time) {
                  return [...prev.slice(-349), msg.latestBar];
                }
                return prev;
              });
            }
            if (msg.latestOverlay) {
              setOverlays((prev) => {
                if (!prev.length) return prev;
                const last = prev[prev.length - 1];
                if (msg.latestOverlay.time === last.time) {
                  return [...prev.slice(0, -1), msg.latestOverlay];
                }
                if (msg.latestOverlay.time > last.time) {
                  return [...prev.slice(-349), msg.latestOverlay];
                }
                return prev;
              });
            }
            if (msg.latestSignal) setLatestSignal(msg.latestSignal);
            if (msg.markers) setMarkers(msg.markers);
            if (msg.optionChain) setOptionChain(msg.optionChain);
            if (msg.optionRecommendation) setRecommendation(msg.optionRecommendation);
          }
        }
      } catch {
        // Ignore parse error
      }
    };

    return () => ws.close();
  }, []);

  const switchMarket = async (symbol: string, interval = activeInterval) => {
    setActiveSymbol(symbol);
    setActiveInterval(interval);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'subscribe', symbol, interval }));
    }
    const res = await fetch(`/api/market/${symbol}?interval=${interval}`);
    const snap = await res.json();
    applySnapshot(snap);
  };

  const handleToggleAutoTrade = async () => {
    if (!portfolio) return;
    const next = !portfolio.autoTradeEnabled;
    const res = await fetch('/api/autotrade', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: next }),
    });
    const data = await res.json();
    setPortfolio(data.portfolio);
    showToast(next ? 'Auto-Trading Engine ACTIVATED' : 'Auto-Trading Engine PAUSED');
  };

  const handleToggleAutoSymbol = async (sym: string) => {
    if (!portfolio) return;
    const exists = portfolio.autoTradeSymbols.includes(sym);
    const next = exists
      ? portfolio.autoTradeSymbols.filter((s) => s !== sym)
      : [...portfolio.autoTradeSymbols, sym];
    const res = await fetch('/api/autotrade', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbols: next }),
    });
    const data = await res.json();
    setPortfolio(data.portfolio);
  };

  const handleToggleSimMode = async () => {
    const next = !simulationMode;
    const res = await fetch('/api/simulation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: next }),
    });
    const data = await res.json();
    setSimulationMode(data.simulationMode);
    showToast(
      data.simulationMode
        ? '24/7 Live Simulator Mode ON (Real-time tick simulation)'
        : 'Live Exchange Polling Mode ON (Yahoo/NSE)'
    );
  };

  const handleRefreshLive = async () => {
    const res = await fetch('/api/market/refresh', { method: 'POST' });
    const data = await res.json();
    if (data.snapshot) applySnapshot(data.snapshot);
    if (data.usdInr) setUsdInr(data.usdInr);
    showToast('Synced latest market candles & USD/INR parity');
  };

  const handleImpulse = async (direction: 'BULL' | 'BEAR') => {
    const res = await fetch('/api/market/impulse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: activeSymbol, direction }),
    });
    const data = await res.json();
    if (data.snapshot) applySnapshot(data.snapshot);
    if (data.portfolio) setPortfolio(data.portfolio);
    showToast(`Injected ${direction === 'BULL' ? '+Bullish' : '-Bearish'} simulated momentum on ${activeSymbol}`);
  };

  const handlePlaceOrder = async (order: any) => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Order failed');
      return;
    }
    setPortfolio(data.portfolio);
    showToast(`Paper Order Filled: ${data.position.contractName} @ ₹${data.position.entryPrice}`);
  };

  const handleClosePosition = async (id: string) => {
    const res = await fetch(`/api/positions/${id}/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Manual Sell / Square-Off' }),
    });
    const data = await res.json();
    if (data.portfolio) setPortfolio(data.portfolio);
    if (data.trade) {
      showToast(
        `Closed ${data.trade.contractName} | Net P&L: ${data.trade.netPnl >= 0 ? '+' : ''}₹${data.trade.netPnl}`
      );
    }
  };

  const handleCloseAll = async () => {
    const res = await fetch('/api/positions/close-all', { method: 'POST' });
    const data = await res.json();
    if (data.portfolio) setPortfolio(data.portfolio);
    showToast('All open paper positions squared off');
  };

  const handleModifyPosition = async (id: string, stopLoss: number | null, target: number | null) => {
    const res = await fetch(`/api/positions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stopLoss, target }),
    });
    const data = await res.json();
    if (data.portfolio) setPortfolio(data.portfolio);
    showToast('Updated Stop-Loss & Target');
  };

  const handleSelectPreset = async (id: string) => {
    const res = await fetch(`/api/strategy/preset/${id}`, { method: 'POST' });
    const data = await res.json();
    setStrategy(data.activeStrategy);
    applySnapshot(data.snapshot);
    showToast(`Loaded strategy: ${data.activeStrategy.name}`);
  };

  const handleSaveStrategy = async (updated: StrategyConfig) => {
    const res = await fetch('/api/strategy', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    const data = await res.json();
    setStrategy(data.activeStrategy);
    applySnapshot(data.snapshot);
    showToast('Strategy saved & recalculated live signals');
  };

  const handleRunBacktest = async () => {
    const res = await fetch('/api/backtest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: activeSymbol, interval: activeInterval }),
    });
    const data = await res.json();
    return data.result;
  };

  const handleResetWallet = async () => {
    const res = await fetch('/api/portfolio/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initialCapital: 1000000 }),
    });
    const data = await res.json();
    setPortfolio(data.portfolio);
    showToast('Virtual Wallet reset to ₹10,00,000');
  };

  const activeInst = instruments.find((i) => i.symbol === activeSymbol);
  const activeQuote = quotes[activeSymbol];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0f19] flex items-center justify-center text-slate-300 text-sm">
        <div className="flex items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
          Loading NIFTY, SENSEX & MCX Live Data Feeds...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-indigo-600 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-xl border border-indigo-400/40">
          {toast}
        </div>
      )}

      {/* Top Terminal Header */}
      <header className="border-b border-slate-800/90 bg-[#0e1420] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center font-bold text-white text-sm shadow">
            BQ
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-white tracking-tight">
                Paper Terminal
              </h1>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-medium">
                NIFTY • SENSEX • MCX
              </span>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center gap-3">
              <span>USD/INR: <strong className="font-mono-num text-slate-200">₹{usdInr}</strong></span>
              <span>Active Strategy: <strong className="text-indigo-300">{strategy?.name}</strong></span>
            </div>
          </div>
        </div>

        {/* Portfolio Summary Pills */}
        {portfolio && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-4">
              <div>
                <div className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Wallet className="w-3 h-3" /> Total Equity
                </div>
                <div className="font-mono-num font-bold text-white">
                  ₹{portfolio.totalEquity.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="border-l border-slate-800 pl-3">
                <div className="text-[10px] text-slate-500">Available Cash</div>
                <div className="font-mono-num font-semibold text-slate-200">
                  ₹{portfolio.cash.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="border-l border-slate-800 pl-3">
                <div className="text-[10px] text-slate-500">Total P&L</div>
                <div
                  className={`font-mono-num font-bold ${
                    portfolio.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {portfolio.totalPnl >= 0 ? '+' : ''}₹{portfolio.totalPnl.toLocaleString('en-IN')} (
                  {portfolio.totalPnlPct}%)
                </div>
              </div>
              <div className="border-l border-slate-800 pl-3 hidden sm:block">
                <div className="text-[10px] text-slate-500">Win Rate</div>
                <div className="font-mono-num font-semibold text-indigo-300">
                  {portfolio.winRate}% ({portfolio.totalTrades})
                </div>
              </div>
            </div>

            {/* Controls */}
            <button
              onClick={handleToggleSimMode}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                simulationMode
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
              }`}
              title="Toggle Real-Time Live Stream vs 24/7 Practice Simulator"
            >
              {simulationMode ? (
                <>
                  <Zap className="w-3.5 h-3.5" />
                  <span>Simulator Mode</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>LIVE REAL-TIME</span>
                </>
              )}
            </button>

            <button
              onClick={handleToggleAutoTrade}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition shadow ${
                portfolio.autoTradeEnabled
                  ? 'bg-emerald-600 text-white border-emerald-400 animate-pulse'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Bot className="w-4 h-4" />
              AUTO-TRADE: {portfolio.autoTradeEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={handleRefreshLive}
              className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white"
              title="Refresh Live Market Quotes"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleResetWallet}
              className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-rose-400"
              title="Reset Virtual Capital to ₹10,00,000"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      {errorMsg && (
        <div className="bg-rose-950/60 border-b border-rose-500/40 px-4 py-2 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Main Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Market Watchlist Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2 border-r border-slate-800/90 bg-[#0d121d] p-3 space-y-4">
          {(['NSE', 'BSE', 'MCX'] as const).map((exch) => {
            const group = instruments.filter((i) => i.exchange === exch);
            if (!group.length) return null;
            return (
              <div key={exch} className="space-y-1.5">
                <div className="px-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span>{exch} {exch === 'MCX' ? 'COMMODITIES' : 'INDICES & OPTIONS'}</span>
                  <span>AUTO</span>
                </div>
                {group.map((inst) => {
                  const q = quotes[inst.symbol];
                  const isActive = activeSymbol === inst.symbol;
                  const isUp = (q?.change ?? 0) >= 0;
                  const isAutoSym = portfolio?.autoTradeSymbols.includes(inst.symbol) ?? false;

                  return (
                    <div
                      key={inst.symbol}
                      onClick={() => switchMarket(inst.symbol)}
                      className={`p-2.5 rounded-lg border cursor-pointer transition flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-indigo-600/15 border-indigo-500/50'
                          : 'bg-slate-900/40 border-slate-800/70 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">{inst.symbol}</span>
                          <span className="text-[9px] px-1 rounded bg-slate-800 text-slate-400">
                            {inst.lotSize}L
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{inst.name}</div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-mono-num font-semibold text-white">
                            {q ? `₹${q.price.toLocaleString('en-IN')}` : '—'}
                          </div>
                          <div
                            className={`text-[10px] font-mono-num ${
                              isUp ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {isUp ? '+' : ''}
                            {q?.changePct ?? 0}%
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isAutoSym}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => handleToggleAutoSymbol(inst.symbol)}
                          title={`Include ${inst.symbol} in Auto-Trade`}
                          className="accent-emerald-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </aside>

        {/* Right Workspace */}
        <main className="lg:col-span-9 xl:col-span-10 p-4 space-y-4 overflow-x-hidden">
          {/* Active Symbol Banner + Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0e1420] border border-slate-800/80 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-800 text-indigo-300">
                    {activeInst?.exchange}
                  </span>
                  <h2 className="text-base font-bold text-white">{activeInst?.name}</h2>
                  <span className="text-xs text-slate-500">({activeInst?.unit})</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                  <span>Hours: {activeInst?.marketHours.start}–{activeInst?.marketHours.end} IST</span>
                  <span>•</span>
                  <span className={activeQuote?.marketOpen ? 'text-emerald-400 font-medium' : 'text-amber-400'}>
                    {activeQuote?.marketOpen ? 'Market OPEN' : 'Exchange Closed'}
                  </span>
                  <span>•</span>
                  <span>Lot: {activeInst?.lotSize}</span>
                  <span>•</span>
                  <span className="text-sky-300">{activeQuote?.source || 'LIVE'}</span>
                  {activeQuote?.updatedAt && (
                    <span className="font-mono-num text-slate-500">
                      ({new Date(activeQuote.updatedAt).toLocaleTimeString('en-IN', { hour12: false })} IST)
                    </span>
                  )}
                </div>
              </div>

              {activeQuote && (
                <div className="flex items-baseline gap-2.5 pl-3 border-l border-slate-800">
                  <span className="text-2xl font-bold font-mono-num text-white">
                    ₹{activeQuote.price.toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`text-xs font-mono-num font-semibold ${
                      activeQuote.change >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {activeQuote.change >= 0 ? '+' : ''}
                    {activeQuote.change} ({activeQuote.changePct}%)
                  </span>
                </div>
              )}
            </div>

            {/* Workspace Tabs */}
            <div className="flex items-center bg-slate-900/90 p-1 rounded-lg border border-slate-800">
              <button
                onClick={() => setActiveTab('terminal')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'terminal' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <CandlestickChart className="w-3.5 h-3.5" /> Trading Terminal
              </button>
              <button
                onClick={() => setActiveTab('options')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'options' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Option Chain & Advisor
              </button>
              <button
                onClick={() => setActiveTab('strategy')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'strategy' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> Strategy Lab & Backtest
              </button>
            </div>
          </div>

          {/* Tab 1: Terminal */}
          {activeTab === 'terminal' && activeInst && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-7">
                  <TradingChart
                    symbol={activeSymbol}
                    interval={activeInterval}
                    onIntervalChange={(iv) => switchMarket(activeSymbol, iv)}
                    candles={candles}
                    overlays={overlays}
                    markers={markers}
                    latestSignal={latestSignal}
                    simulationMode={simulationMode}
                    onInjectImpulse={handleImpulse}
                  />
                </div>
                <div className="xl:col-span-5">
                  <OptionAdvisorPanel
                    instrument={activeInst}
                    spotPrice={activeQuote?.price ?? 0}
                    signal={latestSignal}
                    recommendation={recommendation}
                    optionChain={optionChain}
                    showChain={false}
                    onPlaceOrder={handlePlaceOrder}
                  />
                </div>
              </div>

              {portfolio && (
                <PortfolioPanel
                  portfolio={portfolio}
                  onClosePosition={handleClosePosition}
                  onCloseAll={handleCloseAll}
                  onModifyPosition={handleModifyPosition}
                />
              )}
            </>
          )}

          {/* Tab 2: Options Advisor & Full Chain */}
          {activeTab === 'options' && activeInst && (
            <OptionAdvisorPanel
              instrument={activeInst}
              spotPrice={activeQuote?.price ?? 0}
              signal={latestSignal}
              recommendation={recommendation}
              optionChain={optionChain}
              showChain={true}
              onPlaceOrder={handlePlaceOrder}
            />
          )}

          {/* Tab 3: Strategy Lab & Backtest */}
          {activeTab === 'strategy' && strategy && (
            <StrategyBuilderPanel
              activeSymbol={activeSymbol}
              activeInterval={activeInterval}
              presets={presets}
              strategy={strategy}
              onSelectPreset={handleSelectPreset}
              onSaveStrategy={handleSaveStrategy}
              onRunBacktest={handleRunBacktest}
            />
          )}
        </main>
      </div>
    </div>
  );
}
