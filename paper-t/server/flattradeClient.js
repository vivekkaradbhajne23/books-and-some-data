/**
 * Flattrade Pi API & WebSocket Client for Node.js
 * Reads credentials from /home/ubuntu/nifty_bot/.env (`chmod 600`),
 * performs automated Session -> TOTP -> API Token exchange, caches the daily token,
 * syncs dynamic instrument specs, and streams live ticks & intraday candles.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import WebSocket from 'ws';
import { INSTRUMENT_LIST, syncInstrumentsFromFlattrade } from './instruments.js';

const AUTH_BASE_URL = 'https://authapi.flattrade.in';
const PI_HOST = 'https://piconnect.flattrade.in/PiConnectAPI';
const PI_WEBSOCKET = 'wss://piconnect.flattrade.in/PiConnectWSAPI/';

const DEFAULT_ENV_PATH = process.env.NIFTY_BOT_ENV_FILE || path.resolve('server/data/.env');

const TOKEN_CACHE_PATH = path.resolve('server/data/flattrade_session.json');

/**
 * 1. Load credentials from /home/ubuntu/nifty_bot/.env
 */
export function loadCredentials(envPath = DEFAULT_ENV_PATH) {
  if (!fs.existsSync(envPath)) return null;

  const parsed = {};
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eqIndex = trimmed.indexOf('=');
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    parsed[key] = val;
  }

  const creds = {
    userId: parsed.USER_ID || process.env.USER_ID,
    password: parsed.PASSWORD || process.env.PASSWORD,
    totpSecret: parsed.TOTP_SECRET || process.env.TOTP_SECRET,
    apiKey: parsed.API_KEY || process.env.API_KEY,
    apiSecret: parsed.API_SECRET || process.env.API_SECRET,
  };

  if (!creds.userId || !creds.password || !creds.totpSecret || !creds.apiKey || !creds.apiSecret) {
    return null;
  }
  return creds;
}

/**
 * 2. Pure Node.js RFC 6238 TOTP generator (replaces pyotp.TOTP(secret).now())
 */
function generateTOTP(base32Secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = base32Secret.replace(/=+$/, '').toUpperCase().replace(/\s+/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx >= 0) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }

  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1000000;

  return String(code).padStart(6, '0');
}

function getTodayIstString() {
  const now = new Date();
  const ist = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

function readCachedToken(userId) {
  try {
    if (!fs.existsSync(TOKEN_CACHE_PATH)) return null;
    const cached = JSON.parse(fs.readFileSync(TOKEN_CACHE_PATH, 'utf-8'));
    if (cached.userId === userId && cached.date === getTodayIstString() && cached.token) {
      return cached.token;
    }
  } catch {}
  return null;
}

function writeCachedToken(userId, token) {
  try {
    fs.mkdirSync(path.dirname(TOKEN_CACHE_PATH), { recursive: true });
    fs.writeFileSync(
      TOKEN_CACHE_PATH,
      JSON.stringify({ userId, date: getTodayIstString(), token, updatedAt: new Date().toISOString() }, null, 2)
    );
  } catch (err) {
    console.warn('[Flattrade] Could not cache session token:', err.message);
  }
}

/**
 * 3. Authenticate with Flattrade (Session -> ftauth TOTP -> trade/apitoken)
 */
export async function authenticateFlattrade(creds, forceRefresh = false) {
  if (!forceRefresh) {
    const cached = readCachedToken(creds.userId);
    if (cached) {
      const checkRes = await fetch(`${PI_HOST}/UserDetails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: `jData=${JSON.stringify({ uid: creds.userId })}&jKey=${cached}`,
      });

      const checkJson = await checkRes.json().catch(() => ({}));
      if (String(checkJson.stat || '').toLowerCase() === 'ok') {
        console.log('[Flattrade] Reused active daily session token');
        return cached;
      }
    }
  }

  const authHeaders = {
    Accept: 'application/json',
    'Accept-Language': 'en-US,en;q=0.5',
    Origin: 'https://auth.flattrade.in',
    Referer: 'https://auth.flattrade.in/',
    'User-Agent': 'Mozilla/5.0 (compatible; NiftyBot/1.0)',
  };

  // Step A: Match Python requests.post(url, headers=auth_headers) -> empty body, Content-Length: 0, no Content-Type
  const sessRes = await fetch(`${AUTH_BASE_URL}/auth/session`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Length': '0',
    },
    body: '',
  });
  const sessText = (await sessRes.text()).trim();
  if (!sessRes.ok) {
    throw new Error(`Flattrade /auth/session HTTP ${sessRes.status}: ${sessText.slice(0, 200)}`);
  }

  let sid = '';
  try {
    const sessJson = JSON.parse(sessText);
    if (sessJson && typeof sessJson === 'object') {
      sid = sessJson.session_id || sessJson.sid || '';
    }
  } catch {}
  sid = sid || sessText.replace(/^"|"$/g, '');

  if (!sid) {
    throw new Error(`Flattrade auth/session returned empty session id (status=${sessRes.status}, raw="${sessText}")`);
  }

  // Step B: Password SHA256 + TOTP Login
  const passwordHash = crypto.createHash('sha256').update(creds.password, 'utf-8').digest('hex');
  const otp = generateTOTP(creds.totpSecret);

  const loginRes = await fetch(`${AUTH_BASE_URL}/ftauth`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      UserName: creds.userId,
      Password: passwordHash,
      PAN_DOB: otp,
      App: '',
      ClientID: '',
      Key: '',
      APIKey: creds.apiKey,
      Sid: sid,
      Override: '',
    }),
  });
  const loginBody = await loginRes.json();

  if (String(loginBody.emsg || '').toUpperCase() === 'DUPLICATE') {
    throw new Error('Flattrade reports an existing login session.');
  }
  if (['not_ok', 'error', 'failed'].includes(String(loginBody.stat || '').toLowerCase())) {
    throw new Error(`Flattrade ftauth failed: ${JSON.stringify(loginBody)}`);
  }

  let requestCode = loginBody.request_code || loginBody.code;
  if (!requestCode && loginBody.RedirectURL) {
    const parsedUrl = new URL(loginBody.RedirectURL);
    requestCode = parsedUrl.searchParams.get('code') || parsedUrl.searchParams.get('request_code');
  }
  if (!requestCode) {
    throw new Error(`Flattrade ftauth missing request_code: ${JSON.stringify(loginBody)}`);
  }

  // Step C: Exchange request_code for API token
  const apiSecretHash = crypto
    .createHash('sha256')
    .update(`${creds.apiKey}${requestCode}${creds.apiSecret}`, 'utf-8')
    .digest('hex');

  const tokenRes = await fetch(`${AUTH_BASE_URL}/trade/apitoken`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: creds.apiKey,
      request_code: requestCode,
      api_secret: apiSecretHash,
    }),
  });
  const tokenBody = await tokenRes.json();
  const token = tokenBody.token || tokenBody.usertoken;

  if (!token || ['not_ok', 'error', 'failed'].includes(String(tokenBody.stat || '').toLowerCase())) {
    throw new Error(`Flattrade apitoken failed: ${JSON.stringify(tokenBody)}`);
  }

  writeCachedToken(creds.userId, String(token));
  console.log('[Flattrade] Authenticated successfully and cached daily token');
  return String(token);
}


/**
 * 4. Fetch Historical & Intraday Candles via TPSeries
 */
function parseIstTimestamp(row) {
  if (row.ssboe && Number.isFinite(Number(row.ssboe))) {
    return Number(row.ssboe);
  }
  if (!row.time) return NaN;
  // Format: "11-12-2026 18:05:00" in IST (UTC+5:30)
  const [datePart, timePart = '00:00:00'] = String(row.time).trim().split(/\s+/);
  const [dd, mm, yyyy] = datePart.split(/[-/]/).map(Number);
  const [hh, min, ss] = timePart.split(':').map(Number);
  if (!dd || !mm || !yyyy) return NaN;
  const utcMs = Date.UTC(yyyy, mm - 1, dd, hh || 0, min || 0, ss || 0) - 5.5 * 3600 * 1000;
  return Math.floor(utcMs / 1000);
}


export async function fetchFlattradeCandles({ userId, token, exch, tokenCode, symbol, interval = '5', days = 10 }) {
  const end = Math.floor(Date.now() / 1000);
  const start = end - days * 24 * 60 * 60;

  // Daily candles use EODChartData (returns array of JSON strings)
  if (interval === '1d' || interval === '1D') {
    const sym = `${exch}:${symbol}`;
    const jData = JSON.stringify({ sym, from: String(start), to: String(end) });
    const res = await fetch(`${PI_HOST}/EODChartData`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: `jData=${jData}&jKey=${token}`,
    });
    const rawRows = await res.json();
    if (!Array.isArray(rawRows)) return [];

    return rawRows
      .map((item) => (typeof item === 'string' ? JSON.parse(item) : item))
      .map((r) => ({
        time: parseIstTimestamp(r),
        open: parseFloat(r.into),
        high: parseFloat(r.inth),
        low: parseFloat(r.intl),
        close: parseFloat(r.intc),
        volume: parseFloat(r.intv || '0'),
      }))
      .filter((c) => Number.isFinite(c.time) && c.close > 0)
      .sort((a, b) => a.time - b.time);
  }

  // Intraday candles use TPSeries
  const intervalMap = { '1m': '1', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '60m': '60', '2h': '120' };
  const intrv = intervalMap[String(interval)] || String(interval).replace(/m$/i, '') || '5';

  const jData = JSON.stringify({
    uid: userId,
    exch,
    token: String(tokenCode),
    st: String(start),
    et: String(end),
    intrv,
  });

  const res = await fetch(`${PI_HOST}/TPSeries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: `jData=${jData}&jKey=${token}`,
  });
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];

  return rows
    .filter((r) => String(r.stat || '').toLowerCase() === 'ok')
    .map((r) => ({
      time: parseIstTimestamp(r),
      open: parseFloat(r.into),
      high: parseFloat(r.inth),
      low: parseFloat(r.intl),
      close: parseFloat(r.intc),
      volume: parseFloat(r.intv || '0'),
    }))
    .filter((c) => Number.isFinite(c.time) && c.close > 0)
    .sort((a, b) => a.time - b.time);
}
/**
 * 5. Fetch Live Quote Snapshot via GetQuotes (useful when market is closed / initial load)
 */
export async function fetchFlattradeQuote({ userId, token, exch, tokenCode }) {
  const jData = JSON.stringify({ uid: userId, exch, token: String(tokenCode) });
  const res = await fetch(`${PI_HOST}/GetQuotes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: `jData=${jData}&jKey=${token}`,
  });
  const q = await res.json();
  if (String(q.stat || '').toLowerCase() !== 'ok' || !q.lp) return null;

  return {
    ltp: parseFloat(q.lp),
    open: parseFloat(q.o || q.lp),
    high: parseFloat(q.h || q.lp),
    low: parseFloat(q.l || q.lp),
    prevClose: parseFloat(q.c || q.lp),
    volume: parseInt(q.v || '0', 10),
  };
}
/**
 * 5b. Fetch Live Option Chain via GetOptionChain + GetQuotes (NSE, BSE, MCX)
 */
export async function fetchFlattradeOptionChain({ userId, token, exch, tsym, spotPrice, strikeStep, count = 10 }) {
  const atmStrike = Math.round(spotPrice / strikeStep) * strikeStep;
  const jData = JSON.stringify({
    uid: userId,
    exch,
    tsym,
    strprc: String(atmStrike),
    cnt: String(count),
  });

  const res = await fetch(`${PI_HOST}/GetOptionChain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: `jData=${jData}&jKey=${token}`,
  });
  const data = await res.json();
  if (String(data?.stat || '').toLowerCase() !== 'ok' || !Array.isArray(data.values)) {
    return null;
  }

  const enriched = await Promise.all(
    data.values.map(async (item) => {
      try {
        const qRes = await fetch(`${PI_HOST}/GetQuotes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: `jData=${JSON.stringify({ uid: userId, exch, token: String(item.token) })}&jKey=${token}`,
        });
        const q = await qRes.json();
        return {
          token: String(item.token),
          tsym: item.tsym,
          strikePrice: Number(item.strprc),
          optionType: item.optt, // 'CE' or 'PE'
          expiryDate: item.exd,
          lotSize: Number(item.ls || 1),
          lastPrice: Number(q?.lp || 0),
          openInterest: Number(q?.oi || 0),
          changeinOpenInterest: Number(q?.poi ? Number(q.oi || 0) - Number(q.poi) : 0),
          totalTradedVolume: Number(q?.v || 0),
          bidprice: Number(q?.bp1 || q?.lp || 0),
          askPrice: Number(q?.sp1 || q?.lp || 0),
        };
      } catch {
        return null;
      }
    })
  );

  return enriched.filter(Boolean);
}

/**
 * 6. Full Lifecycle Manager: Auth -> Dynamic Instrument Sync -> Live WebSocket Feed
 */
export class FlattradeFeedManager {
  constructor() {
    this.creds = null;
    this.token = null;
    this.ws = null;
    this.isReady = false;
    this.tokenToSymbol = new Map(); // Maps "NSE|26000" or "MCX|45678" -> "NIFTY" / "NATURALGAS"
    this.latestTicks = new Map();   // Maps symbol -> { ltp, open, high, low, prevClose, volume, updatedAt }
    this.onTickCallback = null;
    this.reconnectTimer = null;
  }

  async init(onTickCallback = null) {
    this.onTickCallback = onTickCallback;
    this.creds = loadCredentials();
    if (!this.creds) {
      console.log('[Flattrade] .env not found or incomplete — running in fallback mode');
      return false;
    }

    try {
      this.token = await authenticateFlattrade(this.creds);
      await syncInstrumentsFromFlattrade({ userId: this.creds.userId, token: this.token });

      // Build subscription list across NSE, BSE, and MCX
      const subscriptions = [];
      this.tokenToSymbol.clear();

      for (const inst of INSTRUMENT_LIST) {
        if (inst.flattrade?.exch && inst.flattrade?.token) {
          const key = `${inst.flattrade.exch}|${inst.flattrade.token}`;
          this.tokenToSymbol.set(key, inst.symbol);
          subscriptions.push(key);

          // Fetch initial quote snapshot immediately so prices are populated even after market hours
          const snap = await fetchFlattradeQuote({
            userId: this.creds.userId,
            token: this.token,
            exch: inst.flattrade.exch,
            tokenCode: inst.flattrade.token,
          });
          if (snap) {
            this.latestTicks.set(inst.symbol, { ...snap, updatedAt: Date.now() });
          }
        }
      }

      this.connectWebSocket(subscriptions);
      this.isReady = true;
      return true;
    } catch (err) {
      console.error('[Flattrade] Initialization failed, falling back to simulator/Yahoo:', err.message);
      this.isReady = false;
      return false;
    }
  }

  connectWebSocket(subscriptions) {
    if (this.ws) {
      try {
        this.ws.terminate();
      } catch {}
    }

    this.ws = new WebSocket(PI_WEBSOCKET);

    this.ws.on('open', () => {
      this.ws.send(
        JSON.stringify({
          t: 'c',
          uid: this.creds.userId,
          actid: this.creds.userId,
          susertoken: this.token,
          source: 'API',
        })
      );
    });

    this.ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.t === 'ck' && msg.s === 'OK') {
          if (subscriptions.length > 0) {
            this.ws.send(JSON.stringify({ t: 't', k: subscriptions.join('#') }));
            console.log(`[Flattrade WS] Subscribed to ${subscriptions.length} live instruments`);
          }
        } else if ((msg.t === 'tk' || msg.t === 'tf') && msg.lp && msg.e && msg.tk) {
          const symbol = this.tokenToSymbol.get(`${msg.e}|${msg.tk}`);
          if (!symbol) return;

          const prev = this.latestTicks.get(symbol) || {};
          const tick = {
            symbol,
            ltp: parseFloat(msg.lp),
            open: msg.o ? parseFloat(msg.o) : prev.open || parseFloat(msg.lp),
            high: msg.h ? parseFloat(msg.h) : prev.high || parseFloat(msg.lp),
            low: msg.l ? parseFloat(msg.l) : prev.low || parseFloat(msg.lp),
            prevClose: msg.c ? parseFloat(msg.c) : prev.prevClose || parseFloat(msg.lp),
            volume: msg.v ? parseInt(msg.v, 10) : prev.volume || 0,
            updatedAt: Date.now(),
          };
          this.latestTicks.set(symbol, tick);
          if (this.onTickCallback) this.onTickCallback(tick);
        }
      } catch {}
    });

    this.ws.on('close', () => {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this.connectWebSocket(subscriptions), 5000);
    });

    this.ws.on('error', (err) => {
      console.warn('[Flattrade WS] Socket error:', err.message);
    });
  }

  getTick(symbol) {
    return this.latestTicks.get(symbol) || null;
  }

  async getCandles(symbol, interval = '5m', days = 10) {
    const inst = INSTRUMENT_LIST.find((i) => i.symbol === symbol);
    if (!this.isReady || !inst?.flattrade?.token) return null;
    return fetchFlattradeCandles({
      userId: this.creds.userId,
      token: this.token,
      exch: inst.flattrade.exch,
      tokenCode: inst.flattrade.token,
      interval,
      days,
    });
  }
}

export const flattradeFeed = new FlattradeFeedManager();