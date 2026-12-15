import React, { useState } from 'react';
import { PortfolioSummary, Position } from '../types';
import { Briefcase, History, Activity, Download, XCircle, Edit3, Check } from 'lucide-react';

interface PortfolioPanelProps {
  portfolio: PortfolioSummary;
  onClosePosition: (id: string) => Promise<void>;
  onCloseAll: () => Promise<void>;
  onModifyPosition: (id: string, sl: number | null, tp: number | null) => Promise<void>;
}

export const PortfolioPanel: React.FC<PortfolioPanelProps> = ({
  portfolio,
  onClosePosition,
  onCloseAll,
  onModifyPosition,
}) => {
  const [subTab, setSubTab] = useState<'positions' | 'trades' | 'logs'>('positions');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSl, setEditSl] = useState<string>('');
  const [editTp, setEditTp] = useState<string>('');

  const startEdit = (pos: Position) => {
    setEditingId(pos.id);
    setEditSl(pos.stopLoss != null ? String(pos.stopLoss) : '');
    setEditTp(pos.target != null ? String(pos.target) : '');
  };

  const saveEdit = async (id: string) => {
    await onModifyPosition(
      id,
      editSl.trim() ? Number(editSl) : null,
      editTp.trim() ? Number(editTp) : null
    );
    setEditingId(null);
  };

  const exportCsv = () => {
    if (!portfolio.trades.length) return;
    const headers = [
      'ClosedAt',
      'Symbol',
      'Exchange',
      'Contract',
      'Side',
      'Qty',
      'Entry',
      'Exit',
      'GrossPnL',
      'Charges',
      'NetPnL',
      'ExitReason',
    ];
    const rows = portfolio.trades.map((t) => [
      t.closedAt,
      t.symbol,
      t.exchange,
      t.contractName,
      t.side,
      t.qty,
      t.entryPrice,
      t.exitPrice,
      t.grossPnl,
      t.charges,
      t.netPnl,
      `"${t.exitReason}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paper-trades-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#0e1420] border border-slate-800/80 rounded-xl overflow-hidden">
      {/* Header Tabs */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#111827] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSubTab('positions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
              subTab === 'positions'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            Open Positions ({portfolio.positions.length})
          </button>
          <button
            onClick={() => setSubTab('trades')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
              subTab === 'trades'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Trade Book ({portfolio.trades.length})
          </button>
          <button
            onClick={() => setSubTab('logs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
              subTab === 'logs'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Signal & Auto Log ({portfolio.signalsLog.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'positions' && portfolio.positions.length > 0 && (
            <button
              onClick={onCloseAll}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 flex items-center gap-1"
            >
              <XCircle className="w-3.5 h-3.5" /> Square-Off All
            </button>
          )}
          {subTab === 'trades' && portfolio.trades.length > 0 && (
            <button
              onClick={exportCsv}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Positions Table */}
      {subTab === 'positions' && (
        <div className="overflow-x-auto">
          {portfolio.positions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No open paper positions right now. Enable <strong className="text-indigo-400">Auto-Trade</strong> or click{' '}
              <strong className="text-emerald-400">Paper Buy Option</strong> from the Advisor panel to start simulating trades!
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900/80 text-slate-400 border-b border-slate-800">
                  <th className="py-2 px-3 text-left">Contract</th>
                  <th className="py-2 px-2 text-left">Side</th>
                  <th className="py-2 px-2 text-right">Qty (Lots)</th>
                  <th className="py-2 px-2 text-right">Avg Entry</th>
                  <th className="py-2 px-2 text-right">Live LTP</th>
                  <th className="py-2 px-2 text-right">SL / Target</th>
                  <th className="py-2 px-2 text-right">Unrealized P&L</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {portfolio.positions.map((pos) => {
                  const isEditing = editingId === pos.id;
                  return (
                    <tr key={pos.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          {pos.contractName}
                          {pos.auto && (
                            <span className="px-1.5 py-0.2 text-[9px] rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              AUTO
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {pos.exchange} • {pos.expiryLabel} • {pos.reason}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            pos.side === 'BUY'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {pos.side}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                        {pos.qty} <span className="text-slate-500">({pos.lots}L)</span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                        ₹{pos.entryPrice.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-white">
                        ₹{pos.ltp.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="number"
                              value={editSl}
                              onChange={(e) => setEditSl(e.target.value)}
                              placeholder="SL"
                              className="w-16 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-[11px] text-rose-300"
                            />
                            <input
                              type="number"
                              value={editTp}
                              onChange={(e) => setEditTp(e.target.value)}
                              placeholder="TP"
                              className="w-16 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-[11px] text-emerald-300"
                            />
                            <button
                              onClick={() => saveEdit(pos.id)}
                              className="p-1 rounded bg-emerald-600 text-white"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-rose-400">{pos.stopLoss ?? '—'}</span>
                            <span className="text-slate-600">/</span>
                            <span className="text-emerald-400">{pos.target ?? '—'}</span>
                            <button
                              onClick={() => startEdit(pos)}
                              className="text-slate-500 hover:text-slate-300"
                              title="Modify SL/Target"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num">
                        <div
                          className={`font-bold ${
                            pos.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {pos.unrealizedPnl >= 0 ? '+' : ''}₹{pos.unrealizedPnl.toLocaleString('en-IN')}
                        </div>
                        <div
                          className={`text-[10px] ${
                            pos.unrealizedPct >= 0 ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          {pos.unrealizedPct >= 0 ? '+' : ''}
                          {pos.unrealizedPct}%
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => onClosePosition(pos.id)}
                          className="px-2.5 py-1 rounded bg-rose-600/20 text-rose-300 border border-rose-500/30 hover:bg-rose-600/35 text-[11px] font-semibold"
                        >
                          Sell / Exit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Closed Trades */}
      {subTab === 'trades' && (
        <div className="overflow-x-auto max-h-80">
          {portfolio.trades.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No closed trades yet. Completed paper trades will appear here with full brokerage & P&L breakdown.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900/80 text-slate-400 border-b border-slate-800">
                  <th className="py-2 px-3 text-left">Time</th>
                  <th className="py-2 px-2 text-left">Contract</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Entry → Exit</th>
                  <th className="py-2 px-2 text-right">Charges</th>
                  <th className="py-2 px-2 text-right">Net P&L</th>
                  <th className="py-2 px-3 text-left">Exit Trigger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {portfolio.trades.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-mono-num text-[11px] text-slate-400">
                      {new Date(t.closedAt).toLocaleTimeString('en-IN', { hour12: false })}
                    </td>
                    <td className="py-2 px-2 font-medium text-white">
                      {t.contractName}
                      {t.auto && (
                        <span className="ml-1.5 text-[9px] px-1 rounded bg-indigo-500/20 text-indigo-300">
                          AUTO
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-slate-300">{t.qty}</td>
                    <td className="py-2 px-2 text-right font-mono-num text-slate-300">
                      ₹{t.entryPrice} → ₹{t.exitPrice}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-slate-400">₹{t.charges}</td>
                    <td
                      className={`py-2 px-2 text-right font-mono-num font-bold ${
                        t.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.netPnl >= 0 ? '+' : ''}₹{t.netPnl.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-slate-300">{t.exitReason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Activity & Signal Logs */}
      {subTab === 'logs' && (
        <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
          {portfolio.signalsLog.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No execution logs yet.
            </div>
          ) : (
            portfolio.signalsLog.map((log) => (
              <div key={log.id} className="px-4 py-2 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-[11px] text-slate-500">
                    {new Date(log.time).toLocaleTimeString('en-IN', { hour12: false })}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-indigo-300">
                    {log.symbol}
                  </span>
                  <span className="text-slate-200">{log.message}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
