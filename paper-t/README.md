# BharatQuant Paper Terminal — Developer Documentation

An automated, real-time Indian market paper trading platform for **NSE (NIFTY 50, BANKNIFTY)**, **BSE (SENSEX)**, and **MCX (Crude Oil, Gold, Silver, Natural Gas, Copper)**. It streams live market ticks, computes technical indicators, evaluates modifiable & custom rule strategies, backtests historical data, runs a Black-Scholes Option Chain + **"Which Option to Buy & When to Sell"** Advisor, and automatically executes & manages paper trades with realistic Indian brokerage/statutory charge simulation.

---

## 1. Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        React + Vite Frontend                            │
│  App.tsx • TradingChart (lightweight-charts) • OptionAdvisorPanel       │
│  StrategyBuilderPanel (Presets, Custom Rules, Backtest) • PortfolioPanel│
└───────────────────────────┬──────────────────────────┬──────────────────┘
                            │ HTTP REST (/api/*)       │ WebSocket (/ws)
                            ▼                          ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     Node.js Express + WS Server                         │
│                          (server/index.js)                              │
├─────────────────┬─────────────────┬──────────────────┬──────────────────┤
│ marketData.js   │ strategyEngine  │ optionsEngine.js │ paperTrader.js   │
│ • Yahoo WS v2   │ • EMA/SMA/VWAP  │ • Black-Scholes  │ • Virtual Wallet │
│   Protobuf Dec. │ • SuperTrend    │ • Delta/Gamma/   │ • Auto-Entry/Exit│
│ • BSE Live API  │ • RSI/MACD/ADX  │   Theta/Vega/IV  │ • Trailing SL    │
│ • Yahoo v8 HTTP │ • Bollinger/ATR │ • 17-Strike Chain│ • Zerodha-style  │
│ • NSE Opt Chain │ • Custom Rules  │ • PCR & Max Pain │   Charges & STT  │
│ • 24/7 Sim Mode │ • Backtester    │ • Option Advisor │ • JSON Persist   │
└─────────────────┴─────────────────┴──────────────────┴──────────────────┘
```

---

## 2. Tech Stack & Open-Source Libraries

| Layer | Package / API | Purpose |
| :--- | :--- | :--- |
| **Runtime** | Node.js (`v26+`, ESM) | Backend server, WebSocket tick engine, strategy & option math |
| **Backend** | `express`, `ws`, `cors` | REST API, static asset hosting (`dist/`), real-time `/ws` push |
| **Indicators** | `technicalindicators` | `EMA`, `SMA`, `RSI`, `MACD`, `BollingerBands`, `ADX`, `ATR` |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4 | Trading terminal SPA |
| **Charting** | `lightweight-charts` (`v4.2.3`) | TradingView HTML5 canvas candlesticks, volume, overlays, markers |
| **Icons** | `lucide-react` | UI iconography |
| **Market Feeds** | Yahoo Finance WS v2 + v8 Chart JSON, BSE `GetSensexDataN`, NSE Option Chain API | Real-time & historical market prices without requiring paid API keys |

---

## 3. Project Structure

```text
paper-t/
├── package.json                  # Scripts (dev, dev:server, dev:client, build, start)
├── tsconfig.json                 # TypeScript configuration for client/src
├── README.md                     # This developer documentation
├── dist/                         # Production Vite bundle (served by Express in `npm start`)
├── server/
│   ├── index.js                  # Express REST API, WebSocket server, 2.5s live loop & tick router
│   ├── instruments.js            # NSE/BSE/MCX specs, lot sizes, strike steps, IST hours, MCX INR conversion
│   ├── marketData.js             # Yahoo WS protobuf decoder, BSE API, Yahoo v8 candles, NSE chain, simulator
│   ├── optionsEngine.js          # Black-Scholes Greeks, 17-strike option chain, PCR, Max Pain, Option Advisor
│   ├── strategyEngine.js         # Indicator calculations, SuperTrend/VWAP, presets, custom rules, Backtester
│   ├── paperTrader.js            # Portfolio state, MTM repricing, Trailing SL, auto-entry/exit, charges
│   └── data/                     # Auto-created persistence directory (gitignored in production)
│       ├── portfolio.json        # Saved wallet, open positions, trade history, signal logs
│       └── strategy.json         # Saved active/modified strategy configuration
└── client/
    ├── index.html
    ├── vite.config.ts            # Vite config with `/api` and `/ws` proxy to localhost:3001
    └── src/
        ├── main.tsx
        ├── index.css
        ├── types.ts              # Shared TypeScript interfaces
        ├── App.tsx               # Main layout, WebSocket client, watchlist, mode & auto-trade controls
        └── components/
            ├── TradingChart.tsx          # TradingView lightweight-charts canvas + indicator overlays + markers
            ├── OptionAdvisorPanel.tsx    # Smart Option Advisor card + 17-strike live Option Chain table
            ├── StrategyBuilderPanel.tsx  # Preset switcher, parameter editor, custom rules, backtest report
            └── PortfolioPanel.tsx        # Open positions (inline SL/TP edit), trade book, CSV export, logs
```

---

## 4. Real-Time Market Data Architecture (`server/marketData.js`)

The platform defaults to **Real-Time Live Streaming Mode** (`simulationMode = false`):

1. **Yahoo Finance Real-Time WebSocket (`wss://streamer.finance.yahoo.com/?version=2`)**:
   - Subscribes to `^NSEI`, `^NSEBANK`, `^BSESN`, `CL=F`, `GC=F`, `SI=F`, `NG=F`, `HG=F`, and `USDINR=X`.
   - Incoming `pricing` payloads are Base64-encoded Protobuf messages decoded directly in `decodeYahooPricingProto()` without external protobuf runtime dependencies.
   - Each tick immediately updates the active candlestick bar (`open/high/low/close`), updates `this.quotes`, recalculates option premiums/Greeks & strategy signals, runs MTM/auto-exit/auto-entry checks, and broadcasts over `/ws` (throttled at 350ms to prevent UI jitter).
2. **Parallel Fast HTTP Live Polling (Every 2.5s)**:
   - `SENSEX`: Queries BSE's live JSON endpoint `https://api.bseindia.com/BseIndiaAPI/api/GetSensexDataN/w?code=16` (`Referer: https://www.bseindia.com/`).
   - Other watched instruments: Polls `https://query1.finance.yahoo.com/v8/finance/chart/{yahooSymbol}?interval=1m&range=1d` and reads `meta.regularMarketPrice` so quotes stay synchronized even between WebSocket frames.
3. **MCX Commodities INR Conversion (`server/instruments.js` -> `convertToMcxInr`)**:
   - **CRUDEOIL (`CL=F`)**: `usdPrice * usdInr` (₹ / Barrel, Lot: 100, Step: 50)
   - **GOLD (`GC=F`)**: `(usdPrice / 31.1034768) * 10 * usdInr * customBasis` (₹ / 10g, Lot: 100, Step: 100)
   - **SILVER (`SI=F`)**: `(usdPrice / 31.1034768) * 1000 * usdInr * customBasis` (₹ / 1kg, Lot: 30, Step: 500)
   - **NATURALGAS (`NG=F`)**: `usdPrice * usdInr` (₹ / mmBtu, Lot: 1250, Step: 5)
   - **COPPER (`HG=F`)**: `usdPrice * 2.20462262 * usdInr * 1.015` (₹ / 1kg, Lot: 2500, Step: 5)
   - Note: `customBasis` defaults to `1.06` (reflecting Indian customs duty & MCX premium over COMEX spot) and can be adjusted via `POST /api/simulation` (`mcxCustomBasis`).
4. **NSE Live Option Chain (`fetchNseOptionChain`)**:
   - Performs a browser cookie handshake on `https://www.nseindia.com` and queries `https://www.nseindia.com/api/option-chain-indices?symbol=NIFTY|BANKNIFTY` (cached 20s).
   - If NSE blocks automated cloud/local requests or markets are closed, `optionsEngine.js` seamlessly generates live Black-Scholes prices & Greeks anchored to the live spot price.
5. **24/7 Practice Simulator Mode (`simulationMode = true`)**:
   - Toggleable from the top header (`LIVE REAL-TIME` ↔ `Simulator Mode`) for practicing outside NSE/BSE hours (`09:15–15:30 IST`) or on weekends.
   - Uses bounded mean-reverting ticks (`simulateTick`) around `prevClose` plus manual `+Bull Surge` / `-Bear Drop` shock buttons to test indicator crossovers and automated option execution on demand.

---

## 5. Options Engine & Smart Advisor (`server/optionsEngine.js`)

- **Black-Scholes-Merton Pricing (`calculateBlackScholes`)**:
  - Uses Indian 91-day T-bill proxy risk-free rate `r = 0.068` (`6.8%`), exact time-to-expiry `yearsToExpiry` derived from `getNextExpiryInfo(instrument)`, and volatility-smile adjusted IV.
  - Outputs `price`, `delta`, `gamma`, `theta` (per day), `vega` (per 1% IV), and `iv`.
- **17-Strike Option Chain (`buildOptionChain`)**:
  - Computes 8 strikes below ATM, ATM, and 8 strikes above ATM, plus **PCR (Put-Call Ratio)**, **Max Pain Strike**, **Resistance Strike** (highest CE OI), and **Support Strike** (highest PE OI).
- **Smart Option Recommendation (`generateOptionRecommendation`)**:
  - **Direction**: Maps `BUY` → `BUY CE`, `SELL` → `BUY PE`, or `HOLD` / low confidence (< 52%) → `WAIT`.
  - **Strike Selection**:
    - `DTE <= 1.5 days`: Picks **1-step ITM** to minimize expiry theta decay.
    - `ADX >= 28 && confidence >= 72`: Picks **ATM** for high gamma momentum.
    - Otherwise: Picks **1-step ITM** (`Delta ~ 0.58`) for higher win probability.
  - **Exit / "When to Sell" Rules**:
    - Calculates option-level `stopLoss`, `target1` (1:1.6 R:R), `target2` (1:2.6 R:R), `trailingTrigger`, underlying spot SL (`spot ± 1.1 * ATR`), indicator reversal condition, and intraday square-off times (`15:15 IST` for NSE/BSE, `23:10 IST` for MCX).

---

## 6. Strategy Engine & Backtester (`server/strategyEngine.js`)

- **Indicators Computed**: `EMA` (Fast/Slow/Trend), `SMA(20)`, `SuperTrend(period, multiplier)`, `Intraday VWAP` (resets daily), `RSI`, `MACD(fast, slow, signal)`, `BollingerBands(period, stdDev)`, `ADX`, and `ATR`.
- **4 Built-in Presets** (`DEFAULT_STRATEGY_PRESETS`):
  - `supertrend_adx`: SuperTrend + ADX Breakout
  - `ema_rsi_vwap`: EMA 9/21 Crossover + RSI + VWAP
  - `macd_bollinger`: MACD + Bollinger Volatility Swing
  - `confluence`: Multi-Indicator AI Confluence
- **Custom Rule Builder (`id: 'custom'`)**:
  - Supports composing arbitrary `BUY` / `SELL` conditions over `PRICE`, `EMA_FAST`, `EMA_SLOW`, `EMA_TREND`, `VWAP`, `RSI`, `MACD_HIST`, `SUPERTREND_DIR`, `ADX`, `BB_UPPER`, `BB_LOWER`, or `NUMBER` with operators `>`, `<`, `cross_above`, `cross_below`.
- **Backtester (`runBacktest`)**:
  - Simulates historical entries, ATR or `%` Stop-Loss & Target, Trailing SL, and signal flips over the loaded candle series, returning `totalTrades`, `wins`, `losses`, `winRate`, `netPnl`, `returnPct`, `profitFactor`, `maxDrawdownPct`, and `recentTrades`.

---

## 7. Paper Trading & Charge Model (`server/paperTrader.js`)

- **Default Capital**: `₹10,00,000` (resettable via `POST /api/portfolio/reset`).
- **Margin Model**:
  - `OPTION`: `100%` of premium (`entryPrice * qty`).
  - `FUTURES`: `14%` simulated SPAN + Exposure margin (`entryPrice * qty * 0.14`).
- **Simulated Statutory Charges (`calculateOrderCharges`, toggleable via `simulateCharges`)**:
  - Brokerage: Flat `₹20` per executed order.
  - STT (on Sell): `0.0625%` (Options) / `0.0125%` (Futures).
  - Exchange Txn + SEBI + Stamp Duty (on Buy) + `18%` GST on brokerage/exchange/SEBI fees.
- **Auto-Trading Lifecycle (`processTickAndAutoTrade`)**:
  - Reprices every open option position on every tick using live Black-Scholes (or NSE LTP) and updates `highestLtp` / `lowestLtp` for Trailing Stop-Loss.
  - Automatically closes positions on **Target Hit**, **Stop-Loss / Trailing SL Hit**, or **Strategy Signal Reversal**.
  - Automatically opens new positions on `autoTradeSymbols` when `autoTradeEnabled === true` and `signalInfo.confidence >= minAutoConfidence`.

---

## 8. API & WebSocket Reference

### REST Endpoints (`http://localhost:3001`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health, `simulationMode`, current `usdInr` |
| `GET` | `/api/bootstrap?symbol=NIFTY&interval=5m` | Initial instruments, quotes, active snapshot, presets, strategy, portfolio |
| `GET` | `/api/market/:symbol?interval=5m&refresh=1` | Fetch candles, indicators, option chain & advisor for symbol |
| `POST` | `/api/market/refresh` | Force-refresh all instruments & `USDINR=X` |
| `POST` | `/api/market/impulse` | `{ symbol, direction: "BULL" \| "BEAR" }` — inject simulated shock |
| `POST` | `/api/simulation` | `{ enabled, tickMs, mcxCustomBasis }` — toggle live vs simulator mode |
| `PUT` | `/api/strategy` | Modify params, filters, risk, or `customRules` and persist to `strategy.json` |
| `POST` | `/api/strategy/preset/:id` | Load a preset (`supertrend_adx`, `ema_rsi_vwap`, `macd_bollinger`, `confluence`) |
| `POST` | `/api/backtest` | `{ symbol, interval }` — run historical backtest using active strategy |
| `POST` | `/api/orders` | Open manual paper `OPTION` or `FUTURES` position |
| `POST` | `/api/positions/:id/close` | Square off a single position |
| `POST` | `/api/positions/close-all` | Square off all open positions |
| `PUT` | `/api/positions/:id` | Modify `{ stopLoss, target, trailingSlPct }` |
| `PUT` | `/api/autotrade` | `{ enabled, symbols, minConfidence, simulateCharges }` |
| `POST` | `/api/portfolio/reset` | `{ initialCapital }` — reset virtual wallet & history |

### WebSocket Stream (`ws://localhost:3001/ws`)

- **Client → Server**: `{ "type": "subscribe", "symbol": "CRUDEOIL", "interval": "5m" }`
- **Server → Client**: `{ "type": "tick", "symbol", "interval", "simulationMode", "usdInr", "quotes", "latestBar", "latestOverlay", "latestSignal", "markers", "optionChain", "optionRecommendation", "portfolio" }`

---

## 9. Local Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. Development mode (Express API/WS on :3001 + Vite HMR on :5173)
npm run dev

# 3. Production build & single-server start (http://localhost:3001)
npm run build
npm start
```

---

## 10. Extending with Official Broker APIs (Optional)

If you want sub-10ms exchange-direct MCX/NSE/BSE WebSocket ticks or real order execution later:
1. Add a broker adapter in `server/marketData.js` (e.g., Zerodha `kiteconnect`, Upstox WebSocket v2, or Angel One `smartapi-javascript`) and pipe incoming ticks into `this.applyLivePriceTick(symbol, interval, ltp, tsSec, 'BROKER_WS')`.
2. Call `this.onLiveTickCallback?.(symbol, ltp)` on each broker tick to automatically drive strategy signals, option repricing, trailing stop-losses, and paper executions.
3. Update `lotSize` or `strikeStep` defaults in `server/instruments.js` whenever SEBI/MCX revises contract specifications.


To access it privately, run this in PowerShell and keep the window open:

ssh -i "C:\Users\vivvishn\Downloads\VK_PROJECTS\paper-t\ssh-key-2026-12-03.key" -N -L 13001:127.0.0.1:3001 ubuntu@130.210.84.184

Then open http://127.0.0.1:13001. Press Ctrl+C to close the tunnel; the server app will keep running.