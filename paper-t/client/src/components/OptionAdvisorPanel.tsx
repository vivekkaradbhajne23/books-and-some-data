import React, { useState } from 'react';
import { Instrument, OptionChain, OptionRecommendation, SignalInfo } from '../types';
import {
  Target,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
} from 'lucide-react';

interface OptionAdvisorPanelProps {
  instrument: Instrument;
  spotPrice: number;
  signal: SignalInfo | null;
  recommendation: OptionRecommendation | null;
  optionChain: OptionChain | null;
  showChain?: boolean;
  onPlaceOrder: (order: {
    symbol: string;
    instrumentType: 'OPTION' | 'FUTURES';
    optionType?: 'CE' | 'PE';
    strike?: number;
    side: 'BUY' | 'SELL';
    lots: number;
    entryPrice: number;
    stopLoss?: number | null;
    target?: number | null;
    trailingSlPct?: number;
    iv?: number;
    expiryLabel?: string;
    reason: string;
  }) => Promise<void>;
}

export const OptionAdvisorPanel: React.FC<OptionAdvisorPanelProps> = ({
  instrument,
  spotPrice,
  signal,
  recommendation,
  optionChain,
  showChain = false,
  onPlaceOrder,
}) => {
  const [lots, setLots] = useState(1);
  const [placing, setPlacing] = useState(false);

  const handleBuyRecommended = async () => {
    if (!recommendation?.side || !recommendation.entryPrice) return;
    setPlacing(true);
    try {
      await onPlaceOrder({
        symbol: instrument.symbol,
        instrumentType: 'OPTION',
        optionType: recommendation.side,
        strike: recommendation.strike,
        side: 'BUY',
        lots,
        entryPrice: recommendation.entryPrice,
        stopLoss: recommendation.stopLoss,
        target: recommendation.target1,
        trailingSlPct: 12,
        iv: recommendation.greeks?.iv ?? 16,
        expiryLabel: recommendation.expiryLabel,
        reason: `Option Advisor (${recommendation.confidence}%): ${recommendation.reasons[0] || 'Signal Match'}`,
      });
    } finally {
      setPlacing(false);
    }
  };

  const handleFuturesOrder = async (side: 'BUY' | 'SELL') => {
    setPlacing(true);
    try {
      const slDist = spotPrice * 0.008;
      const tpDist = spotPrice * 0.018;
      await onPlaceOrder({
        symbol: instrument.symbol,
        instrumentType: 'FUTURES',
        side,
        lots,
        entryPrice: spotPrice,
        stopLoss: Number((side === 'BUY' ? spotPrice - slDist : spotPrice + slDist).toFixed(2)),
        target: Number((side === 'BUY' ? spotPrice + tpDist : spotPrice - tpDist).toFixed(2)),
        trailingSlPct: 0.6,
        reason: `Manual Futures ${side} @ ₹${spotPrice.toFixed(2)}`,
      });
    } finally {
      setPlacing(false);
    }
  };

  const maxOi = optionChain
    ? Math.max(...optionChain.rows.flatMap((r) => [r.CE.oi, r.PE.oi]), 1)
    : 1;

  const isCall = recommendation?.side === 'CE';
  const isPut = recommendation?.side === 'PE';
  const isWait = !recommendation?.side;

  return (
    <div className="space-y-4">
      {/* Option Advisor Card */}
      <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800/80 bg-[#111827] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Smart Option Advisor — Which Option & When to Sell
            </h3>
          </div>
          {recommendation && (
            <span
              className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${
                isCall
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : isPut
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              }`}
            >
              {recommendation.recommendation} • {recommendation.confidence}%
            </span>
          )}
        </div>

        {recommendation && (
          <div className="p-4 space-y-3.5">
            {/* Top Recommendation Banner */}
            <div
              className={`rounded-lg p-3 border ${
                isCall
                  ? 'bg-emerald-950/25 border-emerald-500/25'
                  : isPut
                  ? 'bg-rose-950/25 border-rose-500/25'
                  : 'bg-slate-900/70 border-slate-700/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Recommended Contract ({recommendation.expiryLabel} • {recommendation.dteDays}d DTE)
                  </div>
                  <div className="text-lg font-bold text-white mt-0.5 flex items-center gap-2">
                    {recommendation.contractName}
                    {isCall && <ArrowUpRight className="w-5 h-5 text-emerald-400" />}
                    {isPut && <ArrowDownRight className="w-5 h-5 text-rose-400" />}
                  </div>
                </div>
                {recommendation.entryPrice && (
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Option LTP</div>
                    <div className="text-xl font-bold font-mono-num text-white">
                      ₹{recommendation.entryPrice.toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                {recommendation.strikeRationale}
              </p>
            </div>

            {/* Key Trade Levels */}
            {!isWait && recommendation.entryPrice && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">Entry Zone</div>
                    <div className="text-sm font-bold font-mono-num text-slate-100 mt-0.5">
                      ₹{recommendation.entryPrice}
                    </div>
                  </div>
                  <div className="bg-rose-950/20 border border-rose-500/20 rounded-lg p-2.5">
                    <div className="text-[10px] text-rose-400 uppercase flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" /> Stop-Loss
                    </div>
                    <div className="text-sm font-bold font-mono-num text-rose-300 mt-0.5">
                      ₹{recommendation.stopLoss}
                    </div>
                  </div>
                  <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-lg p-2.5">
                    <div className="text-[10px] text-emerald-400 uppercase flex items-center gap-1">
                      <Target className="w-3 h-3" /> Target 1
                    </div>
                    <div className="text-sm font-bold font-mono-num text-emerald-300 mt-0.5">
                      ₹{recommendation.target1}
                    </div>
                  </div>
                  <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-lg p-2.5">
                    <div className="text-[10px] text-emerald-300 uppercase">Target 2 ({recommendation.riskReward})</div>
                    <div className="text-sm font-bold font-mono-num text-emerald-200 mt-0.5">
                      ₹{recommendation.target2}
                    </div>
                  </div>
                </div>

                {/* Greeks & Margin */}
                {recommendation.greeks && (
                  <div className="grid grid-cols-5 gap-2 bg-slate-900/50 border border-slate-800/80 rounded-lg p-2.5 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-slate-500">Delta (Δ)</div>
                      <div className="font-mono-num text-slate-200 font-medium">{recommendation.greeks.delta}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Theta/d (Θ)</div>
                      <div className="font-mono-num text-rose-400 font-medium">{recommendation.greeks.theta}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">IV %</div>
                      <div className="font-mono-num text-amber-300 font-medium">{recommendation.greeks.iv}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">Lot Size</div>
                      <div className="font-mono-num text-slate-200 font-medium">{recommendation.lotSize}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">1-Lot Cost</div>
                      <div className="font-mono-num text-indigo-300 font-medium">
                        ₹{Math.round((recommendation.capitalRequired || 0) * lots).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* OI & Market Context */}
            <div className="grid grid-cols-3 gap-2 text-xs bg-slate-900/40 rounded-lg p-2.5 border border-slate-800/70">
              <div>
                <span className="text-slate-500 block text-[10px]">PCR (OI)</span>
                <span
                  className={`font-mono-num font-semibold ${
                    recommendation.pcr >= 1.05
                      ? 'text-emerald-400'
                      : recommendation.pcr <= 0.85
                      ? 'text-rose-400'
                      : 'text-slate-200'
                  }`}
                >
                  {recommendation.pcr}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Max Pain</span>
                <span className="font-mono-num font-semibold text-amber-300">
                  {recommendation.maxPainStrike}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Sup / Res OI</span>
                <span className="font-mono-num font-semibold text-slate-200">
                  {recommendation.supportStrike} / {recommendation.resistanceStrike}
                </span>
              </div>
            </div>

            {/* When to Sell / Exit Rules */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                {isWait ? 'Entry Watch Conditions' : 'When to Sell / Exit Checklist'}
              </div>
              <ul className="space-y-1">
                {(isWait && recommendation.whenToBuy ? recommendation.whenToBuy : recommendation.whenToSell).map(
                  (rule, idx) => (
                    <li key={idx} className="text-[11px] text-slate-300 flex items-start gap-1.5 leading-snug">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                      <span>{rule}</span>
                    </li>
                  )
                )}
              </ul>
            </div>

            {/* Strategy Reasons */}
            {signal?.reasons?.length ? (
              <div className="pt-1 border-t border-slate-800/70">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">
                  Active Indicator Triggers
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {signal.reasons.map((r, i) => (
                    <span
                      key={i}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/70"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Quick Trade Execution Controls */}
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-400">Lots:</label>
                <div className="flex items-center border border-slate-700 rounded-lg overflow-hidden bg-slate-900">
                  <button
                    onClick={() => setLots((l) => Math.max(1, l - 1))}
                    className="px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    -
                  </button>
                  <span className="px-2.5 py-1 text-xs font-mono-num text-white">{lots}</span>
                  <button
                    onClick={() => setLots((l) => Math.min(20, l + 1))}
                    className="px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    +
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 font-mono-num">
                  ({lots * instrument.lotSize} qty)
                </span>
              </div>

              <div className="flex items-center gap-2">
                {!isWait && (
                  <button
                    disabled={placing}
                    onClick={handleBuyRecommended}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white shadow transition disabled:opacity-50 ${
                      isCall
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-rose-600 hover:bg-rose-500'
                    }`}
                  >
                    {placing ? 'Placing...' : `Paper Buy ${recommendation.strike} ${recommendation.side}`}
                  </button>
                )}
                <button
                  disabled={placing}
                  onClick={() => handleFuturesOrder('BUY')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                >
                  Buy Fut
                </button>
                <button
                  disabled={placing}
                  onClick={() => handleFuturesOrder('SELL')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25"
                >
                  Short Fut
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Full Option Chain Table */}
      {showChain && optionChain && (
        <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/80 bg-[#111827] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                {instrument.symbol} Live Option Chain ({optionChain.expiryLabel})
              </h3>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-3">
              <span>Spot: <strong className="text-white font-mono-num">₹{optionChain.spotPrice}</strong></span>
              <span>ATM: <strong className="text-indigo-400 font-mono-num">{optionChain.atmStrike}</strong></span>
              <span>PCR: <strong className="text-emerald-400 font-mono-num">{optionChain.pcr}</strong></span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {optionChain.rows[0]?.source === 'NSE_LIVE_CHAIN' ? 'NSE Live Feed' : 'Black-Scholes Live Greeks'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900/90 text-slate-400 border-b border-slate-800">
                  <th className="py-2 px-2 text-left">Action</th>
                  <th className="py-2 px-2 text-right">CE OI</th>
                  <th className="py-2 px-2 text-right">CE IV</th>
                  <th className="py-2 px-2 text-right">CE Δ</th>
                  <th className="py-2 px-2 text-right text-emerald-400">CE LTP</th>
                  <th className="py-2 px-3 text-center bg-slate-800/80 text-white font-semibold">STRIKE</th>
                  <th className="py-2 px-2 text-left text-rose-400">PE LTP</th>
                  <th className="py-2 px-2 text-left">PE Δ</th>
                  <th className="py-2 px-2 text-left">PE IV</th>
                  <th className="py-2 px-2 text-left">PE OI</th>
                  <th className="py-2 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {optionChain.rows.map((row) => {
                  const isRecStrike = recommendation?.strike === row.strike && recommendation?.side;
                  return (
                    <tr
                      key={row.strike}
                      className={`hover:bg-slate-800/40 transition ${
                        row.isAtm ? 'bg-indigo-950/30' : ''
                      } ${isRecStrike ? 'ring-1 ring-inset ring-indigo-500/60' : ''}`}
                    >
                      <td className="py-1.5 px-2">
                        <button
                          onClick={() =>
                            onPlaceOrder({
                              symbol: instrument.symbol,
                              instrumentType: 'OPTION',
                              optionType: 'CE',
                              strike: row.strike,
                              side: 'BUY',
                              lots,
                              entryPrice: row.CE.ltp,
                              stopLoss: Number((row.CE.ltp * 0.78).toFixed(2)),
                              target: Number((row.CE.ltp * 1.45).toFixed(2)),
                              trailingSlPct: 12,
                              iv: row.CE.iv,
                              expiryLabel: optionChain.expiryLabel,
                              reason: `Option Chain Buy ${row.strike} CE`,
                            })
                          }
                          className="px-2 py-0.5 text-[10px] font-semibold rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30"
                        >
                          Buy CE
                        </button>
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-num relative">
                        <div
                          className="absolute inset-y-0.5 right-0 bg-emerald-500/10 pointer-events-none"
                          style={{ width: `${Math.min(100, (row.CE.oi / maxOi) * 100)}%` }}
                        />
                        <span className="relative text-slate-300">{(row.CE.oi / 1000).toFixed(0)}k</span>
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-num text-slate-400">{row.CE.iv}%</td>
                      <td className="py-1.5 px-2 text-right font-mono-num text-slate-300">{row.CE.delta}</td>
                      <td className="py-1.5 px-2 text-right font-mono-num font-semibold text-emerald-300">
                        ₹{row.CE.ltp.toFixed(2)}
                      </td>

                      <td className="py-1.5 px-3 text-center font-mono-num font-bold bg-slate-900/90 text-white">
                        {row.strike}
                        {row.isAtm && (
                          <span className="ml-1 text-[9px] px-1 py-0.2 rounded bg-indigo-600 text-white">
                            ATM
                          </span>
                        )}
                      </td>

                      <td className="py-1.5 px-2 text-left font-mono-num font-semibold text-rose-300">
                        ₹{row.PE.ltp.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-2 text-left font-mono-num text-slate-300">{row.PE.delta}</td>
                      <td className="py-1.5 px-2 text-left font-mono-num text-slate-400">{row.PE.iv}%</td>
                      <td className="py-1.5 px-2 text-left font-mono-num relative">
                        <div
                          className="absolute inset-y-0.5 left-0 bg-rose-500/10 pointer-events-none"
                          style={{ width: `${Math.min(100, (row.PE.oi / maxOi) * 100)}%` }}
                        />
                        <span className="relative text-slate-300">{(row.PE.oi / 1000).toFixed(0)}k</span>
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        <button
                          onClick={() =>
                            onPlaceOrder({
                              symbol: instrument.symbol,
                              instrumentType: 'OPTION',
                              optionType: 'PE',
                              strike: row.strike,
                              side: 'BUY',
                              lots,
                              entryPrice: row.PE.ltp,
                              stopLoss: Number((row.PE.ltp * 0.78).toFixed(2)),
                              target: Number((row.PE.ltp * 1.45).toFixed(2)),
                              trailingSlPct: 12,
                              iv: row.PE.iv,
                              expiryLabel: optionChain.expiryLabel,
                              reason: `Option Chain Buy ${row.strike} PE`,
                            })
                          }
                          className="px-2 py-0.5 text-[10px] font-semibold rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30"
                        >
                          Buy PE
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
