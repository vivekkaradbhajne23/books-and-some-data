# ROLE & OBJECTIVE
Act as a Principal Full-Stack Systems Engineer and Quantitative Trading Architect. Your task is to build a complete, lightweight, production-grade, self-hosted algorithmic and manual trading platform for Indian markets integrated with the **Flattrade Pi API**, deployable via **Docker Compose** and **GitHub Actions** on an **Oracle Cloud Infrastructure (OCI) Ubuntu VM** with a static public IP.

You must strictly adhere to all architectural constraints, zero-hardcoding rules, database schemas, API contracts, and risk-management invariants defined below. Output complete, working, production-ready code without placeholders or `TODO` stubs.

---

# 1. TECH STACK & INFRASTRUCTURE
- **Backend:** Python 3.12, FastAPI, Uvicorn (`asyncio`), SQLAlchemy 2.0 (Async) with `aiosqlite`, `pandas`, `pandas-ta`, `pyotp`, `websockets`, `httpx`, `yfinance`, `apscheduler`, `pydantic-settings`.
- **Database:** SQLite in **WAL (Write-Ahead Logging) mode** (`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;`) for zero-configuration, high-concurrency, low-RAM persistence.
- **Frontend:** React 18 (Vite + TypeScript), Tailwind CSS, **TradingView Lightweight Charts** (`lightweight-charts`), Lucide Icons (`lucide-react`). Built into static HTML/JS/CSS assets served via Caddy to keep runtime RAM near zero.
- **Reverse Proxy & SSL:** Caddy (`Caddyfile`) handling automatic HTTPS (or HTTP over IP) and WebSocket `/ws` upgrades.
- **CI/CD & Containerization:** Multi-stage `Dockerfile` for frontend, slim Python `Dockerfile` for backend, `docker-compose.yml`, and `.github/workflows/deploy.yml` configured for a self-hosted GitHub Actions runner on the OCI Ubuntu VM.

---

# 2. ENVIRONMENT VARIABLES (`.env` CONTRACT)
The application reads configuration strictly from `.env` (generate an identical `.env.example` template):
```env
USER_ID=
PASSWORD=
TOTP_SECRET=
API_KEY=
API_SECRET=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
AUTH_BASE_URL=
PI_WEBSOCKET=
PI_HOST=
```
- **Default Virtual Paper Capital:** Configure an optional setting `INITIAL_PAPER_CAPITAL=100000.0` (default ₹1,00,000.00) in `config.py`.
- **Timezone:** All market schedules, timestamps, and auto square-off jobs must strictly operate in `Asia/Kolkata` (IST).

---

# 3. CORE ARCHITECTURAL INVARIANTS (NON-NEGOTIABLE)

### A. Zero Hardcoding & Dynamic Morning Bootstrap (`08:45 AM IST`)
- **NEVER** hardcode instrument tokens, lot sizes, strike intervals, or expiry dates in the codebase.
- Implement a **Morning Bootstrap Service** (`backend/app/market/bootstrap.py`) executed automatically on container startup and scheduled daily at `08:45 AM IST` (Monday–Friday) via `APScheduler`:
  1. **Headless TOTP Authentication (`backend/app/broker/auth.py`):**
     - Generate current 6-digit OTP via `pyotp.TOTP(TOTP_SECRET).now()`.
     - Compute SHA-256 hash of `PASSWORD` and `API_KEY + request_code + API_SECRET` per Flattrade Pi OAuth/Auth API specification against `AUTH_BASE_URL`.
     - Store the resulting daily `jKey` session token in memory and SQLite (`system_state` table) so container restarts during the day reuse the valid session without re-logging in unnecessarily.
  2. **Dynamic Scrip Master Sync:**
     - Download Flattrade's daily Scrip Master symbol files (NSE, NFO, BSE, MCX) and upsert into SQLite (`instruments` table).
     - Cache exchange (`NSE`, `NFO`), token, trading symbol, underlying name (`NIFTY`, `BANKNIFTY`, `FINNIFTY`, etc.), expiry date, strike price, option type (`CE`/`PE`/`FUT`/`EQ`), `lot_size`, `tick_size`, and `freeze_qty`.
     - Implement an **Instrument Resolver** (`resolve_canonical_symbol(canonical_name)`) capable of resolving dynamic identifiers such as `NIFTY_CURRENT_WEEK_ATM_CE`, `NIFTY_CURRENT_WEEK_ATM_PE`, `BANKNIFTY_CURRENT_MONTH_FUT`, or raw exchange symbols at runtime.
  3. **Watchlist Sync:**
     - Fetch the user's saved market watchlists from `PI_HOST` (`MWList` / `MarketWatch`) and sync symbols into the active subscription pool. Allow adding/removing symbols from the UI and syncing back to Flattrade.
  4. **Historical Data Warmup (`Flattrade TPSeries` + `yfinance`):**
     - Pre-load intraday historical OHLCV bars (`1m`, `5m`, `15m`) via Flattrade's `TPSeries` endpoint for watchlist symbols and active option strikes.
     - Use `yfinance` (mapping Indian tickers dynamically, e.g., `NIFTY` -> `^NSEI`, `BANKNIFTY` -> `^NSEBANK`, equities -> `<SYMBOL>.NS`) to fetch multi-day/hourly historical lookback data (e.g., 60 days) so long-period technical indicators (EMA 200, RSI 14, ATR 14) compute immediately at `09:15 AM IST` without cold-start lag.
     - Persist incoming live option ticks into local `1m` OHLCV bars in SQLite (`option_candles` table) to build a local historical option price dataset over time.

### B. Single WebSocket Multiplexer
- Broker APIs enforce strict limits on concurrent WebSocket connections. Open **only one** upstream WebSocket connection to `PI_WEBSOCKET` (`backend/app/broker/ws_manager.py`).
- Implement automatic reconnection with exponential backoff and automatic re-subscription of all active tokens upon reconnect.
- Build an internal `asyncio` Pub/Sub **Stream Multiplexer** that broadcasts normalized tick events (`symbol`, `token`, `exchange`, `ltp`, `open`, `high`, `low`, `close`, `volume`, `oi`, `bid`, `ask`, `timestamp`) to:
  1. Connected browser clients via FastAPI WebSocket (`/ws/stream`).
  2. The real-time OHLCV Candle Aggregator (`backend/app/market/candle_engine.py`).
  3. The Paper Order Matching Engine & Active Position Risk Manager (`backend/app/execution/risk_manager.py`).
- **Dynamic Option Chain Subscription:** When the user opens the Option Chain modal for an underlying and expiry (e.g., ATM ± 15 strikes), dynamically subscribe to those CE/PE tokens on the upstream WebSocket. Unsubscribe unused tokens when switching expiries or closing the chain to conserve bandwidth.

### C. Dual-Mode Execution Engine (`PAPER` <-> `LIVE` Toggle)
- Implement an **Execution Router** (`backend/app/execution/router.py`) controlled by a global mode switch (`PAPER` or `LIVE`) plus per-strategy mode overrides (`OFF`, `PAPER`, `LIVE`).
- Both manual orders (from the UI Order Pad) and automated strategy orders emit a unified `OrderIntent` schema.
- **In `PAPER` Mode (`backend/app/execution/paper_engine.py`):**
  - Market orders fill immediately at current live LTP (or best Ask for Buy / best Bid for Sell).
  - Limit and Stop-Loss orders sit in an in-memory active order book and trigger instantaneously when incoming live ticks cross the trigger/limit price.
  - Validate sufficient virtual margin/balance before accepting paper orders.
- **In `LIVE` Mode (`backend/app/broker/rest_client.py`):**
  - Route orders to Flattrade's `PlaceOrder` endpoint using dynamic lot sizes (`qty = lots * instrument.lot_size`).
  - Enforce idempotency tokens and rate-limit guards to prevent duplicate order bursts.
  - Poll/listen for Flattrade order status updates (`COMPLETE`, `REJECTED`, `TRIGGER_PENDING`) and reconcile actual average fill price.

### D. Mandatory Hard Stop-Loss + Trailing Stop-Loss & Autonomous Exit Lifecycle
- **Capital Protection Rule:** Automated strategies are **strictly forbidden** from entering any trade without specifying both a **Hard Stop-Loss** and a **Trailing Stop-Loss** configuration:
  - `hard_sl_pts` (mandatory float > 0; or ATR-derived points computed at entry)
  - `trail_activate_pts` (mandatory float > 0: profit points required to activate trailing)
  - `trail_step_pts` (mandatory float > 0: step increment for ratcheting the stop-loss)
- **Position & Risk Manager (`backend/app/execution/risk_manager.py`) Execution Flow:**
  1. **Validation:** Reject any strategy `EnterIntent` missing `hard_sl_pts`, `trail_activate_pts`, or `trail_step_pts`.
  2. **Atomic Entry + Broker Hard SL:**
     - Immediately upon confirmation of an entry fill, compute `initial_sl_price = fill_price - hard_sl_pts` (for Long) or `fill_price + hard_sl_pts` (for Short), rounded to the instrument's dynamic `tick_size`.
     - In `LIVE` mode, immediately place a **Broker-Side Stop-Loss (`SL-LMT` / `SL-M`) order** via Flattrade API so the hard stop-loss resides safely on exchange servers even if the OCI VM loses network connectivity.
     - In `PAPER` mode, bind a high-priority `HARD_SL` monitor directly to the tick stream.
  3. **Tick-Level Trailing Engine:**
     - On every live tick for an open position, update `peak_price` (`max(peak_price, ltp)` for Long; `min(peak_price, ltp)` for Short).
     - Calculate `unrealized_profit_pts = peak_price - entry_price` (Long) or `entry_price - peak_price` (Short).
     - Once `unrealized_profit_pts >= trail_activate_pts`, compute the candidate trailed SL price. Whenever the candidate SL improves upon `current_sl_price` by at least `trail_step_pts`:
       - Update `current_sl_price` in SQLite and memory.
       - In `LIVE` mode, call Flattrade's `ModifyOrder` API to ratchet the existing exchange SL order in place (modifying an open SL order avoids incurring an extra ₹5 order charge).
  4. **Autonomous Exit Triggers (Whichever Occurs First):**
     - **Hard / Trailed SL Hit:** Exchange or Paper engine fills the SL order; position closes and strategy state resets to `FLAT`.
     - **Strategy Exit Signal (`exit_position()`):** When the strategy's exit condition triggers early, the Risk Manager **first cancels the pending broker/paper SL order**, places a Market exit order, and reconciles P&L.
     - **Mandatory Intraday Auto Square-Off (`15:15 IST`):** A scheduled job at `15:15 IST` automatically cancels all pending SL/Limit orders and squares off all open intraday positions across both Paper and Live modes.
     - **Emergency Global Kill-Switch:** An API/UI button and Telegram command (`/kill`) that immediately halts all strategies, cancels all open orders, squares off all positions, and switches global mode to `PAPER`.

### E. Indian Market Charges & Net Take-Home Balance Engine (`backend/app/execution/charges.py`)
- Every executed order (both `PAPER` and `LIVE`) passes through the **Charges Calculator** immediately upon fill before updating account balances:
  - **Brokerage:** Flat **₹5.00 per executed order** (configurable via `BROKERAGE_PER_ORDER=5.0`).
  - **Statutory Taxes & Levies (Accurate Indian Market Rates):**
    - **STT / CTT:** Segment-specific (e.g., Equity Options Sell: `0.1%` on premium; Equity Futures Sell: `0.02%`; Equity Intraday Sell: `0.025%`).
    - **Exchange Transaction Charges:** NSE/BSE segment-specific rates (e.g., NSE Options `0.03503%` on premium, NSE Futures `0.00173%`, NSE Equity `0.00297%`).
    - **SEBI Turnover Fees:** `₹10 per crore` (`0.0001%`) across all segments.
    - **Stamp Duty (Buy-side only):** Options Buy `0.003%`, Futures Buy `0.002%`, Equity Intraday Buy `0.003%`.
    - **GST:** `18%` on `(Brokerage + Exchange Transaction Charges + SEBI Turnover Charges)`.
  - **Take-Home Net P&L Ledger (`ledger` table):**
    - Record granular breakdown per trade: `gross_pnl`, `brokerage`, `stt`, `exchange_txn`, `sebi_fee`, `stamp_duty`, `gst`, `total_charges`, and `net_take_home_pnl = gross_pnl - total_charges`.
    - Automatically credit/debit `net_take_home_pnl` to the active `paper_balance` (or sync with live funds) and send a formatted trade receipt to Telegram via `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`.

---

# 4. DATABASE SCHEMA (SQLITE WAL MODE)
Define clean SQLAlchemy async models in `backend/app/database.py` with proper indexes:
1. `system_state`: `key` (PK), `value`, `updated_at` (stores daily `jKey`, global `execution_mode`, `paper_balance`, `kill_switch_active`).
2. `instruments`: `token` (PK), `exchange`, `tsym` (trading symbol), `underlying`, `instrument_type`, `expiry`, `strike`, `option_type`, `lot_size`, `tick_size`, `updated_at`.
3. `candles`: `id` (PK), `token`, `timeframe` (`1m`, `5m`, `15m`, `1d`), `timestamp`, `open`, `high`, `low`, `close`, `volume`, `oi` (unique index on `token, timeframe, timestamp`).
4. `strategies`: `id` (PK), `name`, `description`, `code` (Python Pine-style script), `mode` (`OFF`, `PAPER`, `LIVE`), `config_json` (symbol, timeframe, lots, `hard_sl_pts`, `trail_activate_pts`, `trail_step_pts`, `square_off_time`), `daily_max_loss`, `is_active`, `created_at`, `updated_at`.
5. `positions`: `id` (PK), `strategy_id` (nullable for manual trades), `mode` (`PAPER` or `LIVE`), `token`, `tsym`, `exchange`, `side` (`LONG` or `SHORT`), `qty`, `entry_price`, `current_ltp`, `peak_price`, `initial_sl_price`, `current_sl_price`, `trail_activated` (bool), `broker_sl_order_id` (nullable), `status` (`OPEN`, `CLOSED`), `opened_at`, `closed_at`.
6. `orders`: `id` (PK), `position_id`, `strategy_id`, `broker_order_id` (nullable), `mode` (`PAPER` or `LIVE`), `token`, `tsym`, `side` (`BUY` or `SELL`), `order_type` (`MKT`, `LMT`, `SL-LMT`, `SL-M`), `qty`, `price`, `trigger_price`, `filled_price`, `status` (`PENDING`, `OPEN`, `COMPLETE`, `CANCELLED`, `REJECTED`), `reject_reason`, `created_at`, `updated_at`.
7. `ledger`: `id` (PK), `position_id`, `strategy_id`, `mode` (`PAPER` or `LIVE`), `tsym`, `side`, `qty`, `entry_price`, `exit_price`, `gross_pnl`, `brokerage`, `stt`, `exchange_txn`, `sebi_fee`, `stamp_duty`, `gst`, `total_charges`, `net_pnl`, `balance_after`, `closed_at`.

---

# 5. PINE-STYLE STRATEGY ENGINE (`backend/app/strategies/`)
Design an intuitive, safe, sandboxed Python DSL (`base.py`) so users can write strategies that read like TradingView Pine Script:
- **Built-in Vectorized Indicators:** `ema(series, length)`, `sma(series, length)`, `rsi(series, length)`, `atr(df, length)`, `vwap(df)`, `bollinger_bands(series, length, std)`, `supertrend(df, period, multiplier)`, `crossover(series_a, series_b)`, `crossunder(series_a, series_b)`.
- **Built-in Position & Order Methods:** `self.enter_long()`, `self.enter_short()`, `self.exit_position()`, `position.is_flat`, `position.is_long`, `position.is_short`, `position.unrealized_pnl`.
- **Included Default Template (`templates/ema_crossover.py`):** Provide a complete, ready-to-run strategy trading dynamic `NIFTY_CURRENT_WEEK_ATM_CE` on 5-minute candles using 9/21 EMA crossover + RSI filter, configured with `hard_sl_pts=15.0`, `trail_activate_pts=10.0`, `trail_step_pts=5.0`, and `square_off_time="15:15"`.

---

# 6. FRONTEND UI SPECIFICATIONS (`frontend/src/`)
Build a clean, dark-mode, low-latency trading terminal UI with real-time WebSocket updates:
1. **`TopBar.tsx`:**
   - Displays live connection status (Flattrade Auth & WebSocket health), current Nifty/BankNifty spot ticks, **Net Take-Home Balance** (Paper vs Live), a prominent **Global Mode Toggle (`PAPER` / `LIVE`)** with confirmation modal when switching to `LIVE`, and a red **EMERGENCY KILL-SWITCH** button.
2. **`WatchlistPanel.tsx`:**
   - Displays synced Flattrade watchlist symbols with real-time LTP, absolute change, and % change. Allows searching instruments from the dynamic Scrip Master to add/remove symbols. Clicking any symbol loads its chart.
3. **`ChartPanel.tsx`:**
   - Powered by `lightweight-charts`. Supports timeframe switching (`1m`, `5m`, `15m`, `1D`), real-time candle updates on every tick, toggleable indicator overlays (EMA 9, EMA 21, EMA 200, VWAP, Bollinger Bands, RSI sub-pane), and visual horizontal price lines showing active Entry Price and live Trailed Stop-Loss level for the selected symbol.
4. **`OptionChainModal.tsx` (or Split View):**
   - Select underlying (`NIFTY`, `BANKNIFTY`, `FINNIFTY`, etc.) and expiry date dynamically populated from Flattrade.
   - Displays real-time Call (CE) and Put (PE) rows around ATM with live LTP, % Change, OI, Volume, and quick `Buy CE` / `Buy PE` / `Chart` action buttons. Clicking any Call or Put strike immediately loads its live candlestick chart and real-time ticks in `ChartPanel.tsx`.
5. **`OrderPad.tsx`:**
   - Manual Buy/Sell order ticket supporting `MKT` and `LMT` orders, Lot quantity selector (automatically showing total quantity based on dynamic lot size), and mandatory/optional Hard SL & Trailing SL inputs for manual trades.
6. **`PositionsLedger.tsx`:**
   - Tabbed bottom panel showing:
     - **Open Positions:** Live LTP, Unrealized Gross & Net P&L, Initial Hard SL, **Live Trailed SL**, Trail Status badge (`WAITING` / `TRAILING ACTIVE`), and one-click `Exit` button.
     - **Order Book:** All pending/open/executed/rejected orders with status badges.
     - **Net P&L Ledger:** Completed trades showing Gross P&L, itemized Charges (`₹5 Brokerage + Taxes`), and **Take-Home Net P&L** summary cards.
7. **`StrategyEditor.tsx`:**
   - View, create, edit, and validate Pine-style Python strategy scripts in the browser, configure risk parameters (`hard_sl_pts`, `trail_activate_pts`, `trail_step_pts`, `lots`, `daily_max_loss`), and toggle each strategy independently between `OFF`, `PAPER`, and `LIVE`.

---

# 7. DEPLOYMENT & GITHUB CI/CD FILES
Generate production-ready deployment configurations:
1. **`backend/Dockerfile`:** Python 3.12-slim image installing dependencies cleanly, running Uvicorn with single worker (required so the single upstream WebSocket multiplexer and in-memory state remain unified).
2. **`frontend/Dockerfile`:** Node 20 Alpine build stage compiling Vite React app, copying `/dist` to Caddy or serving via lightweight static volume.
3. **`Caddyfile`:** Reverse proxies `/api/*` and `/ws/*` to `backend:8000` and serves the static React SPA for all other routes.
4. **`docker-compose.yml`:** Orchestrates `backend` and `caddy` services with persistent named volumes for SQLite data (`./data:/app/data`) and `.env` injection, plus `restart: unless-stopped`.
5. **`.github/workflows/deploy.yml`:** GitHub Actions workflow triggered on `push` to `main` (runs on `[self-hosted, linux, ubuntu]`), pulls latest code, rebuilds Docker containers with `docker compose up -d --build`, prunes dangling images, and verifies the `/api/health` endpoint.

---

# 8. STEP-BY-STEP EXECUTION ORDER
Generate the complete codebase systematically stage-by-stage without omitting files or abbreviating logic:
1. **Stage 1:** Core Configuration, SQLite WAL Database Models, and Telegram Notifier (`config.py`, `database.py`, `telegram.py`).
2. **Stage 2:** Flattrade Automated TOTP Auth, REST Client, Dynamic Morning Bootstrap (`08:45 AM`), `yfinance` Historical Loader, Option Chain Builder, Candle Engine, and Single WebSocket Multiplexer (`auth.py`, `rest_client.py`, `bootstrap.py`, `option_chain.py`, `candle_engine.py`, `ws_manager.py`).
3. **Stage 3:** Indian Charges Calculator (`₹5` + Taxes), Paper Matching Engine, Mandatory Hard + Trailing SL Risk Manager (`15:15 IST` square-off), Execution Router, and Scheduler (`charges.py`, `paper_engine.py`, `risk_manager.py`, `router.py`, `scheduler.py`).
4. **Stage 4:** Pine-Style Strategy DSL, Indicators, Runner, and Default Template (`base.py`, `runner.py`, `templates/ema_crossover.py`).
5. **Stage 5:** FastAPI REST/WS Endpoints (`routes_market.py`, `routes_trade.py`, `routes_strategy.py`, `ws_routes.py`, `main.py`).
6. **Stage 6:** Complete React + TypeScript + TradingView Lightweight Charts Frontend (`frontend/src/*`).
7. **Stage 7:** Containerization & GitHub Actions CI/CD (`Dockerfile`s, `Caddyfile`, `docker-compose.yml`, `.github/workflows/deploy.yml`, `.env.example`, `README.md`).

Start immediately with **Stage 1 & Stage 2** and proceed cleanly through all stages.