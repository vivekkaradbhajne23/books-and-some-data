import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, CrosshairMode, IChartApi, ISeriesApi } from 'lightweight-charts';
import { Candle, OverlayPoint, SignalInfo, SignalMarker } from '../types';
import { TrendingUp, TrendingDown, Layers, Zap } from 'lucide-react';

interface TradingChartProps {
  symbol: string;
  interval: string;
  onIntervalChange: (iv: string) => void;
  candles: Candle[];
  overlays: OverlayPoint[];
  markers: SignalMarker[];
  latestSignal: SignalInfo | null;
  simulationMode: boolean;
  onInjectImpulse: (dir: 'BULL' | 'BEAR') => void;
}

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '1d'];

export const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  interval,
  onIntervalChange,
  candles,
  overlays,
  markers,
  latestSignal,
  simulationMode,
  onInjectImpulse,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const emaFastRef = useRef<ISeriesApi<'Line'> | null>(null);
  const emaSlowRef = useRef<ISeriesApi<'Line'> | null>(null);
  const vwapRef = useRef<ISeriesApi<'Line'> | null>(null);
  const stRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbUpRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbLowRef = useRef<ISeriesApi<'Line'> | null>(null);

  const [showOverlays, setShowOverlays] = useState({
    ema: true,
    vwap: true,
    supertrend: true,
    bb: false,
  });

  // Create chart once
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0e1420' },
        textColor: '#94a3b8',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#182235' },
        horzLines: { color: '#182235' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: '#1e293b',
      },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false,
      },
      localization: {
        timeFormatter: (ts: number) => {
          const d = new Date(ts * 1000);
          return d.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
        },
      },
      width: containerRef.current.clientWidth,
      height: 410,
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#10b981',
      downColor: '#ef4444',
      borderUpColor: '#10b981',
      borderDownColor: '#ef4444',
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    const emaFast = chart.addLineSeries({ color: '#38bdf8', lineWidth: 1, title: 'EMA Fast' });
    const emaSlow = chart.addLineSeries({ color: '#f59e0b', lineWidth: 1, title: 'EMA Slow' });
    const vwap = chart.addLineSeries({ color: '#a855f7', lineWidth: 1, lineStyle: 2, title: 'VWAP' });
    const st = chart.addLineSeries({ color: '#22c55e', lineWidth: 2, title: 'SuperTrend' });
    const bbUp = chart.addLineSeries({ color: '#64748b', lineWidth: 1, lineStyle: 3, title: 'BB Upper' });
    const bbLow = chart.addLineSeries({ color: '#64748b', lineWidth: 1, lineStyle: 3, title: 'BB Lower' });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    emaFastRef.current = emaFast;
    emaSlowRef.current = emaSlow;
    vwapRef.current = vwap;
    stRef.current = st;
    bbUpRef.current = bbUp;
    bbLowRef.current = bbLow;

    const handleResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // Update series data
  useEffect(() => {
    if (!candleSeriesRef.current || !candles.length) return;

    candleSeriesRef.current.setData(
      candles.map((c) => ({
        time: c.time as any,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeriesRef.current?.setData(
      candles.map((c) => ({
        time: c.time as any,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)',
      }))
    );

    if (markers?.length) {
      candleSeriesRef.current.setMarkers(
        markers.map((m) => ({
          time: m.time as any,
          position: m.position,
          color: m.color,
          shape: m.shape,
          text: m.text,
        }))
      );
    } else {
      candleSeriesRef.current.setMarkers([]);
    }

    const toLine = (key: keyof OverlayPoint) =>
      overlays
        .filter((o) => o[key] != null)
        .map((o) => ({ time: o.time as any, value: Number(o[key]) }));

    emaFastRef.current?.setData(showOverlays.ema ? toLine('emaFast') : []);
    emaSlowRef.current?.setData(showOverlays.ema ? toLine('emaSlow') : []);
    vwapRef.current?.setData(showOverlays.vwap ? toLine('vwap') : []);
    bbUpRef.current?.setData(showOverlays.bb ? toLine('bbUpper') : []);
    bbLowRef.current?.setData(showOverlays.bb ? toLine('bbLower') : []);

    if (showOverlays.supertrend) {
      stRef.current?.setData(
        overlays
          .filter((o) => o.supertrend != null)
          .map((o) => ({
            time: o.time as any,
            value: Number(o.supertrend),
            color: o.supertrendDir === 1 ? '#10b981' : '#ef4444',
          }))
      );
    } else {
      stRef.current?.setData([]);
    }
  }, [candles, overlays, markers, showOverlays]);

  // Fit content when symbol or interval changes
  useEffect(() => {
    chartRef.current?.timeScale().fitContent();
  }, [symbol, interval]);

  const ind = latestSignal?.indicators;

  return (
    <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl overflow-hidden flex flex-col">
      {/* Chart Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#111827]">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-900/90 rounded-lg p-0.5 border border-slate-800">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => onIntervalChange(tf)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                  interval === tf
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 ml-1">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            {(
              [
                ['ema', 'EMA', 'text-sky-400'],
                ['supertrend', 'SuperTrend', 'text-emerald-400'],
                ['vwap', 'VWAP', 'text-purple-400'],
                ['bb', 'BB', 'text-slate-300'],
              ] as const
            ).map(([key, label, color]) => (
              <button
                key={key}
                onClick={() => setShowOverlays((prev) => ({ ...prev, [key]: !prev[key] }))}
                className={`px-2 py-0.5 text-[11px] rounded border transition ${
                  showOverlays[key]
                    ? `border-slate-600 bg-slate-800/90 ${color} font-medium`
                    : 'border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {simulationMode && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-amber-400/90 flex items-center gap-1 mr-1">
              <Zap className="w-3 h-3" /> Sim Shock:
            </span>
            <button
              onClick={() => onInjectImpulse('BULL')}
              className="px-2 py-1 text-[11px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded hover:bg-emerald-500/25 flex items-center gap-1"
            >
              <TrendingUp className="w-3 h-3" /> +Bull Surge
            </button>
            <button
              onClick={() => onInjectImpulse('BEAR')}
              className="px-2 py-1 text-[11px] font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30 rounded hover:bg-rose-500/25 flex items-center gap-1"
            >
              <TrendingDown className="w-3 h-3" /> -Bear Drop
            </button>
          </div>
        )}
      </div>

      {/* Canvas */}
      <div ref={containerRef} className="w-full" />

      {/* Live Indicator Telemetry Bar */}
      {ind && (
        <div className="px-3.5 py-2 border-t border-slate-800/80 bg-[#0b101b] flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">EMA Fast/Slow:</span>
            <span className="font-mono-num text-sky-400">{ind.emaFast ?? '—'}</span>
            <span className="text-slate-600">/</span>
            <span className="font-mono-num text-amber-400">{ind.emaSlow ?? '—'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">SuperTrend:</span>
            <span
              className={`font-mono-num font-medium ${
                ind.supertrendDir === 1 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {ind.supertrend ?? '—'} ({ind.supertrendDir === 1 ? 'BULL' : 'BEAR'})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">VWAP:</span>
            <span className="font-mono-num text-purple-400">{ind.vwap ?? '—'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">RSI:</span>
            <span
              className={`font-mono-num font-medium ${
                (ind.rsi ?? 50) >= 70
                  ? 'text-rose-400'
                  : (ind.rsi ?? 50) <= 30
                  ? 'text-emerald-400'
                  : 'text-slate-200'
              }`}
            >
              {ind.rsi ?? '—'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">ADX:</span>
            <span className="font-mono-num text-slate-200">{ind.adx ?? '—'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">ATR:</span>
            <span className="font-mono-num text-slate-300">{ind.atr ?? '—'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">MACD Hist:</span>
            <span
              className={`font-mono-num ${
                (ind.macdHist ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {ind.macdHist ?? '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
