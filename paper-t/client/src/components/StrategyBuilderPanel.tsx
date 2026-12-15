import React, { useEffect, useState } from 'react';
import { CustomRule, StrategyConfig } from '../types';
import { Sliders, Play, Save, Plus, Trash2, BarChart3, CheckCircle2 } from 'lucide-react';

interface BacktestResult {
  totalTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  returnPct: number;
  profitFactor: number;
  maxDrawdownPct: number;
  recentTrades: Array<{
    side: string;
    entryTime: number;
    exitTime: number;
    entry: number;
    exit: number;
    pnl: number;
    reason: string;
  }>;
}

interface StrategyBuilderPanelProps {
  activeSymbol: string;
  activeInterval: string;
  presets: StrategyConfig[];
  strategy: StrategyConfig;
  onSelectPreset: (id: string) => Promise<void>;
  onSaveStrategy: (updated: StrategyConfig) => Promise<void>;
  onRunBacktest: () => Promise<BacktestResult>;
}

const OPERANDS = [
  { value: 'PRICE', label: 'Spot / Close Price' },
  { value: 'EMA_FAST', label: 'EMA Fast' },
  { value: 'EMA_SLOW', label: 'EMA Slow' },
  { value: 'EMA_TREND', label: 'EMA Trend' },
  { value: 'VWAP', label: 'VWAP' },
  { value: 'RSI', label: 'RSI' },
  { value: 'MACD_HIST', label: 'MACD Histogram' },
  { value: 'SUPERTREND_DIR', label: 'SuperTrend Dir (+1/-1)' },
  { value: 'ADX', label: 'ADX Strength' },
  { value: 'BB_UPPER', label: 'Bollinger Upper' },
  { value: 'BB_LOWER', label: 'Bollinger Lower' },
  { value: 'NUMBER', label: 'Fixed Number' },
];

export const StrategyBuilderPanel: React.FC<StrategyBuilderPanelProps> = ({
  activeSymbol,
  activeInterval,
  presets,
  strategy,
  onSelectPreset,
  onSaveStrategy,
  onRunBacktest,
}) => {
  const [draft, setDraft] = useState<StrategyConfig>(strategy);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [backtesting, setBacktesting] = useState(false);
  const [backtest, setBacktest] = useState<BacktestResult | null>(null);

  useEffect(() => {
    setDraft(strategy);
  }, [strategy]);

  const updateParam = (key: keyof StrategyConfig['params'], val: number) => {
    setDraft((prev) => ({ ...prev, params: { ...prev.params, [key]: val } }));
  };

  const updateFilter = (key: keyof StrategyConfig['filters'], val: boolean) => {
    setDraft((prev) => ({ ...prev, filters: { ...prev.filters, [key]: val } }));
  };

  const updateRisk = (key: keyof StrategyConfig['risk'], val: number | boolean | string) => {
    setDraft((prev) => ({ ...prev, risk: { ...prev.risk, [key]: val } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveStrategy(draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleBacktest = async () => {
    setBacktesting(true);
    try {
      await onSaveStrategy(draft);
      const res = await onRunBacktest();
      setBacktest(res);
    } finally {
      setBacktesting(false);
    }
  };

  const addCustomRule = (side: 'BUY' | 'SELL') => {
    const newRule: CustomRule = {
      id: `rule-${Date.now()}`,
      side,
      left: 'EMA_FAST',
      op: side === 'BUY' ? 'cross_above' : 'cross_below',
      right: 'EMA_SLOW',
      value: 0,
    };
    setDraft((prev) => ({
      ...prev,
      id: 'custom',
      name: 'Custom Rule Strategy',
      customRules: [...(prev.customRules || []), newRule],
    }));
  };

  const updateRule = (id: string, patch: Partial<CustomRule>) => {
    setDraft((prev) => ({
      ...prev,
      id: 'custom',
      customRules: prev.customRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const removeRule = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      id: 'custom',
      customRules: prev.customRules.filter((r) => r.id !== id),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Preset Selector */}
      <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-400" />
              Modifiable Strategy & Indicator Engine
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize indicator periods, filters, risk rules, or build custom BUY/SELL logic. Changes apply live to Auto-Trading & Option Signals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={saving}
              onClick={handleSave}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 disabled:opacity-50"
            >
              {savedNotice ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {savedNotice ? 'Saved & Active!' : saving ? 'Saving...' : 'Apply & Save Strategy'}
            </button>
            <button
              disabled={backtesting}
              onClick={handleBacktest}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30 flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              {backtesting ? 'Running...' : `Backtest ${activeSymbol} (${activeInterval})`}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {presets.map((p) => {
            const active = draft.id === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onSelectPreset(p.id)}
                className={`text-left p-3 rounded-lg border transition ${
                  active
                    ? 'bg-indigo-600/15 border-indigo-500/60 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">{p.name}</div>
                <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{p.description}</div>
              </button>
            );
          })}
          <button
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                id: 'custom',
                name: 'Custom Rule Builder',
                description: 'User-defined multi-indicator entry & exit rules.',
              }))
            }
            className={`text-left p-3 rounded-lg border transition ${
              draft.id === 'custom'
                ? 'bg-purple-600/15 border-purple-500/60 text-white'
                : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <div className="text-xs font-semibold">Custom Rule Builder</div>
            <div className="text-[11px] text-slate-400 mt-1">
              Compose custom BUY & SELL rules using any indicator combination.
            </div>
          </button>
        </div>
      </div>

      {/* Indicator Parameters + Risk & Filters Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Indicator Params */}
        <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Technical Indicator Parameters
          </h4>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {(
              [
                ['emaFast', 'EMA Fast', 2, 100, 1],
                ['emaSlow', 'EMA Slow', 3, 200, 1],
                ['emaTrend', 'EMA Trend', 10, 250, 1],
                ['rsiPeriod', 'RSI Period', 3, 50, 1],
                ['rsiOverbought', 'RSI Overbought', 55, 95, 1],
                ['rsiOversold', 'RSI Oversold', 5, 45, 1],
                ['superTrendPeriod', 'SuperTrend ATR', 3, 50, 1],
                ['superTrendMultiplier', 'SuperTrend Mult', 1, 8, 0.1],
                ['adxPeriod', 'ADX Period', 5, 50, 1],
                ['adxThreshold', 'Min ADX Trend', 10, 50, 1],
                ['macdFast', 'MACD Fast', 4, 40, 1],
                ['macdSlow', 'MACD Slow', 8, 80, 1],
              ] as const
            ).map(([key, label, min, max, step]) => (
              <div key={key}>
                <label htmlFor={`param-${key}`} className="block text-[11px] text-slate-400 mb-1">
                  {label}
                </label>
                <input
                  id={`param-${key}`}
                  name={key}
                  type="number"
                  min={min}
                  max={max}
                  step={step}
                  value={draft.params[key]}
                  onChange={(e) => updateParam(key, Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono-num text-white focus:border-indigo-500 outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Filters & Execution Mode */}
        <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Signal Filters & Auto-Trade Mode
          </h4>
          <div className="space-y-2.5 text-xs">
            {(
              [
                ['useVwapFilter', 'Require Price vs VWAP Alignment', 'Longs only above VWAP, Shorts below VWAP'],
                ['useAdxFilter', 'Require ADX Trend Strength Filter', 'Avoid false signals in sideways markets'],
                ['useRsiFilter', 'Filter Overbought/Oversold Extremes', 'Prevent chasing exhausted moves'],
                ['useEmaTrendFilter', 'Require Long-Term EMA Trend', 'Align trades with EMA Trend direction'],
              ] as const
            ).map(([key, title, sub]) => (
              <label
                key={key}
                className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-900/60 border border-slate-800/80 cursor-pointer hover:border-slate-700"
              >
                <input
                  type="checkbox"
                  checked={draft.filters[key]}
                  onChange={(e) => updateFilter(key, e.target.checked)}
                  className="mt-0.5 accent-indigo-500"
                />
                <div>
                  <div className="text-slate-200 font-medium">{title}</div>
                  <div className="text-[11px] text-slate-500">{sub}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800">
            <label className="block text-[11px] text-slate-400 mb-1.5">Auto-Trade Execution Vehicle</label>
            <div className="grid grid-cols-2 gap-2">
              {(['OPTIONS', 'FUTURES'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => updateRisk('tradeMode', mode)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                    draft.risk.tradeMode === mode
                      ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {mode === 'OPTIONS' ? 'Buy Recommended CE/PE' : 'Futures / Index Lots'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Risk & Position Sizing */}
        <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl p-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Risk Management & Trailing SL
          </h4>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Capital / Trade (%)</label>
              <input
                type="number"
                min={2}
                max={50}
                value={draft.risk.capitalPerTradePct}
                onChange={(e) => updateRisk('capitalPerTradePct', Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Max Open Positions</label>
              <input
                type="number"
                min={1}
                max={12}
                value={draft.risk.maxOpenPositions}
                onChange={(e) => updateRisk('maxOpenPositions', Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Max Lots / Trade</label>
              <input
                type="number"
                min={1}
                max={20}
                value={draft.risk.lotMultiplier}
                onChange={(e) => updateRisk('lotMultiplier', Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Trailing SL (%)</label>
              <input
                type="number"
                min={0}
                max={25}
                step={0.1}
                value={draft.risk.trailingSlPct}
                onChange={(e) => updateRisk('trailingSlPct', Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Stop-Loss (%)</label>
              <input
                type="number"
                min={0.2}
                max={15}
                step={0.1}
                value={draft.risk.stopLossPct}
                onChange={(e) => updateRisk('stopLossPct', Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Target (%)</label>
              <input
                type="number"
                min={0.5}
                max={30}
                step={0.1}
                value={draft.risk.targetPct}
                onChange={(e) => updateRisk('targetPct', Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 font-mono-num text-white"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.risk.useAtrSlTp}
              onChange={(e) => updateRisk('useAtrSlTp', e.target.checked)}
              className="accent-indigo-500"
            />
            Use ATR Volatility-Adaptive Stop-Loss & Target
          </label>
        </div>
      </div>

      {/* Custom Rule Builder */}
      <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Custom Condition Rules {draft.id === 'custom' ? '(ACTIVE)' : '(Click "Custom Rule Builder" above to activate)'}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => addCustomRule('BUY')}
              className="px-2.5 py-1 text-xs rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add BUY Rule
            </button>
            <button
              onClick={() => addCustomRule('SELL')}
              className="px-2.5 py-1 text-xs rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add SELL Rule
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {draft.customRules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-lg p-2.5 text-xs"
            >
              <span
                className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                  rule.side === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                {rule.side}
              </span>
              <select
                value={rule.left}
                onChange={(e) => updateRule(rule.id, { left: e.target.value })}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
              >
                {OPERANDS.filter((o) => o.value !== 'NUMBER').map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <select
                value={rule.op}
                onChange={(e) => updateRule(rule.id, { op: e.target.value as CustomRule['op'] })}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-indigo-300 font-medium"
              >
                <option value="cross_above">Crosses Above</option>
                <option value="cross_below">Crosses Below</option>
                <option value=">">Greater Than (&gt;)</option>
                <option value="<">Less Than (&lt;)</option>
              </select>
              <select
                value={rule.right}
                onChange={(e) => updateRule(rule.id, { right: e.target.value })}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200"
              >
                {OPERANDS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {rule.right === 'NUMBER' && (
                <input
                  type="number"
                  value={rule.value}
                  onChange={(e) => updateRule(rule.id, { value: Number(e.target.value) })}
                  className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono-num text-white"
                />
              )}
              <button
                onClick={() => removeRule(rule.id)}
                className="ml-auto text-slate-500 hover:text-rose-400 p-1"
                title="Remove rule"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Backtest Results */}
      {backtest && (
        <div className="bg-[#0e1420] border border-indigo-500/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              Backtest Report — {activeSymbol} ({activeInterval})
            </h4>
            <span className="text-xs text-slate-400">{backtest.totalTrades} simulated trades</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800">
              <div className="text-[11px] text-slate-400">Net P&L</div>
              <div
                className={`text-base font-bold font-mono-num ${
                  backtest.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {backtest.netPnl >= 0 ? '+' : ''}₹{backtest.netPnl.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800">
              <div className="text-[11px] text-slate-400">Win Rate</div>
              <div className="text-base font-bold font-mono-num text-white">
                {backtest.winRate}% ({backtest.wins}W / {backtest.losses}L)
              </div>
            </div>
            <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800">
              <div className="text-[11px] text-slate-400">Profit Factor</div>
              <div className="text-base font-bold font-mono-num text-indigo-300">{backtest.profitFactor}</div>
            </div>
            <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800">
              <div className="text-[11px] text-slate-400">Return %</div>
              <div className="text-base font-bold font-mono-num text-slate-200">{backtest.returnPct}%</div>
            </div>
            <div className="bg-slate-900/70 rounded-lg p-3 border border-slate-800">
              <div className="text-[11px] text-slate-400">Max Drawdown</div>
              <div className="text-base font-bold font-mono-num text-rose-400">{backtest.maxDrawdownPct}%</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
