// import { WebSocket } from 'ws';
// import { INSTRUMENTS, INSTRUMENT_LIST, convertToMcxInr, isMarketOpen } from './instruments.js';
import { WebSocket } from 'ws';
import { INSTRUMENTS, INSTRUMENT_LIST, convertToMcxInr, isMarketOpen } from './instruments.js';
import { flattradeFeed, fetchFlattradeQuote, fetchFlattradeOptionChain } from './flattradeClient.js';


const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

/**
 * Decodes Yahoo Finance PricingData protobuf payload from wss://streamer.finance.yahoo.com/?version=2
 */
function decodeYahooPricingProto(base64Msg) {
  const buf = Buffer.from(base64Msg, 'base64');
  let i = 0;
  const out = {};

  const readVarint = () => {
    let res = 0n;
    let shift = 0n;
    while (i < buf.length) {
      const b = BigInt(buf[i++]);
      res |= (b & 0x7fn) << shift;
      if ((b & 0x80n) === 0n) break;
      shift += 7n;
    }
    return res;
  };

  while (i < buf.length) {
    const tag = Number(readVarint());
    const field = tag >> 3;
    const wire = tag & 7;
    if (wire === 0) {
      const v = readVarint();
      if (field === 3) out.time = Number((v >> 1n) ^ -(v & 1n));
      else if (field === 9) out.volume = Number((v >> 1n) ^ -(v & 1n));
    } else if (wire === 2) {
      const len = Number(readVarint());
      const s = buf.subarray(i, i + len).toString('utf8');
      i += len;
      if (field === 1) out.id = s;
      else if (field === 5) out.exchange = s;
    } else if (wire === 5) {
      const f = buf.readFloatLE(i);
      i += 4;
      if (field === 2) out.price = Number(f.toFixed(4));
      else if (field === 8) out.changePercent = Number(f.toFixed(2));
      else if (field === 10) out.dayHigh = Number(f.toFixed(2));
      else if (field === 11) out.dayLow = Number(f.toFixed(2));
      else if (field === 12) out.change = Number(f.toFixed(2));
    } else if (wire === 1) {
      i += 8;
    } else {
      break;
    }
  }
  return out;
}

// export class MarketDataService {
//   constructor() {
//     this.usdInr = 92.68;
//     this.candles = new Map(); // key: `${symbol}:${interval}` -> array of { time, open, high, low, close, volume }
//     this.quotes = new Map();  // symbol -> quote object
//     this.nseOptionCache = new Map();
//     this.nseCookies = '';
//     this.nseCookieTime = 0;
//     this.mcxCustomBasis = 1.06;
//     this.simState = new Map();
//     this.yahooWs = null;
//     this.yahooWsConnected = false;
//     this.onLiveTickCallback = null;
//     this.yahooToSymbols = new Map();

//     for (const inst of INSTRUMENT_LIST) {
//       const list = this.yahooToSymbols.get(inst.yahooSymbol) || [];
//       list.push(inst.symbol);
//       this.yahooToSymbols.set(inst.yahooSymbol, list);
//     }
//   }

//   setOnLiveTick(cb) {
//     this.onLiveTickCallback = cb;
//   }

//   /**
//    * Connects to Yahoo Finance real-time WebSocket stream for sub-second live updates.
//    */
//   startYahooLiveStream(getActiveInterval) {
//     if (this.yahooWs) {
//       try {
//         this.yahooWs.close();
//       } catch {
//         // Ignore
//       }
//     }

//     const subscribeList = [
//       ...new Set(INSTRUMENT_LIST.map((i) => i.yahooSymbol)),
//       'USDINR=X',
//     ];

//     const connect = () => {
//       try {
//         const ws = new WebSocket('wss://streamer.finance.yahoo.com/?version=2');
//         this.yahooWs = ws;

//         ws.on('open', () => {
//           this.yahooWsConnected = true;
//           ws.send(JSON.stringify({ subscribe: subscribeList }));
//           console.log('[LiveStream] Connected to Yahoo Finance Real-Time WebSocket');
//         });

//         ws.on('message', (raw) => {
//           try {
//             const msg = JSON.parse(raw.toString());
//             if (msg?.type !== 'pricing' || !msg?.message) return;
//             const decoded = decodeYahooPricingProto(msg.message);
//             if (!decoded?.id || !decoded?.price) return;

//             if (decoded.id === 'USDINR=X') {
//               if (decoded.price > 60 && decoded.price < 130) {
//                 this.usdInr = Number(decoded.price.toFixed(4));
//               }
//               return;
//             }

//             const mappedSymbols = this.yahooToSymbols.get(decoded.id) || [];
//             const interval = getActiveInterval();
//             for (const sym of mappedSymbols) {
//               const inst = INSTRUMENTS[sym];
//               if (!inst) continue;

//               const rawPrice =
//                 inst.exchange === 'MCX'
//                   ? convertToMcxInr(inst, decoded.price, this.usdInr, this.mcxCustomBasis)
//                   : decoded.price;

//               const livePrice = Number(
//                 (Math.round(rawPrice / inst.tickSize) * inst.tickSize).toFixed(2)
//               );
//               const tsSec = decoded.time
//                 ? Math.floor(decoded.time / 1000)
//                 : Math.floor(Date.now() / 1000);

//               this.applyLivePriceTick(
//                 sym,
//                 interval,
//                 livePrice,
//                 tsSec,
//                 inst.exchange === 'MCX' ? 'YAHOO_WS_MCX_REALTIME' : 'YAHOO_WS_REALTIME'
//               );

//               if (this.onLiveTickCallback) {
//                 this.onLiveTickCallback(sym, livePrice);
//               }
//             }
//           } catch {
//             // Ignore malformed protobuf frame
//           }
//         });

//         ws.on('close', () => {
//           this.yahooWsConnected = false;
//           setTimeout(connect, 4000);
//         });

//         ws.on('error', () => {
//           this.yahooWsConnected = false;
//         });
//       } catch {
//         this.yahooWsConnected = false;
//         setTimeout(connect, 5000);
//       }
//     };

//     connect();
//   }


export class MarketDataService {
  constructor() {
    this.usdInr = 92.68;
    this.candles = new Map(); // key: `${symbol}:${interval}` -> array of { time, open, high, low, close, volume }
    this.quotes = new Map();  // symbol -> quote object
    this.nseOptionCache = new Map();
    this.nseCookies = '';
    this.nseCookieTime = 0;
    this.mcxCustomBasis = 1.06;
    this.simState = new Map();
    this.yahooWs = null;
    this.yahooWsConnected = false;
    this.flattradeConnected = false;
    this.onLiveTickCallback = null;
    this.yahooToSymbols = new Map();

    for (const inst of INSTRUMENT_LIST) {
      const list = this.yahooToSymbols.get(inst.yahooSymbol) || [];
      list.push(inst.symbol);
      this.yahooToSymbols.set(inst.yahooSymbol, list);
    }
  }

  setOnLiveTick(cb) {
    this.onLiveTickCallback = cb;
  }

  /**
   * Connects to Flattrade Pi WebSocket when /home/ubuntu/nifty_bot/.env is present,
   * otherwise falls back to Yahoo Finance real-time WebSocket stream.
   */
  async startYahooLiveStream(getActiveInterval) {
    const ftOk = await flattradeFeed.init((tick) => {
      const inst = INSTRUMENTS[tick.symbol];
      if (!inst || !tick.ltp) return;

      const livePrice = Number(
        (Math.round(tick.ltp / inst.tickSize) * inst.tickSize).toFixed(2)
      );
      const interval = getActiveInterval();

      if (!this.quotes.has(tick.symbol) && tick.prevClose) {
        this.quotes.set(tick.symbol, {
          symbol: tick.symbol,
          price: livePrice,
          prevClose: Number(tick.prevClose.toFixed(2)),
          open: Number((tick.open || livePrice).toFixed(2)),
          high: Number((tick.high || livePrice).toFixed(2)),
          low: Number((tick.low || livePrice).toFixed(2)),
          change: Number((livePrice - tick.prevClose).toFixed(2)),
          changePct: Number((((livePrice - tick.prevClose) / tick.prevClose) * 100).toFixed(2)),
          source: `FLATTRADE_${inst.exchange}_LIVE`,
          marketOpen: isMarketOpen(inst),
          updatedAt: Date.now(),
        });
      }

      this.applyLivePriceTick(
        tick.symbol,
        interval,
        livePrice,
        Math.floor(Date.now() / 1000),
        `FLATTRADE_${inst.exchange}_LIVE`
      );

      if (this.onLiveTickCallback) {
        this.onLiveTickCallback(tick.symbol, livePrice);
      }
    });

    if (ftOk) {
      this.flattradeConnected = true;
      for (const inst of INSTRUMENT_LIST) {
        const snap = flattradeFeed.getTick(inst.symbol);
        if (snap && snap.ltp) {
          const price = Number((Math.round(snap.ltp / inst.tickSize) * inst.tickSize).toFixed(2));
          const prevClose = snap.prevClose || price;
          this.quotes.set(inst.symbol, {
            symbol: inst.symbol,
            price,
            prevClose: Number(prevClose.toFixed(2)),
            open: Number((snap.open || price).toFixed(2)),
            high: Number((snap.high || price).toFixed(2)),
            low: Number((snap.low || price).toFixed(2)),
            change: Number((price - prevClose).toFixed(2)),
            changePct: prevClose ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0,
            source: `FLATTRADE_${inst.exchange}_SNAP`,
            marketOpen: isMarketOpen(inst),
            updatedAt: Date.now(),
          });
        }
      }
      console.log('[LiveStream] Connected to Flattrade Pi WebSocket (NSE / BSE / MCX)');
      return;
    }

    if (this.yahooWs) {
      try {
        this.yahooWs.close();
      } catch {
        // Ignore
      }
    }

    const subscribeList = [
      ...new Set(INSTRUMENT_LIST.map((i) => i.yahooSymbol)),
      'USDINR=X',
    ];

    const connect = () => {
      try {
        const ws = new WebSocket('wss://streamer.finance.yahoo.com/?version=2');
        this.yahooWs = ws;

        ws.on('open', () => {
          this.yahooWsConnected = true;
          ws.send(JSON.stringify({ subscribe: subscribeList }));
          console.log('[LiveStream] Connected to Yahoo Finance Real-Time WebSocket (Fallback)');
        });

        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(raw.toString());
            if (msg?.type !== 'pricing' || !msg?.message) return;
            const decoded = decodeYahooPricingProto(msg.message);
            if (!decoded?.id || !decoded?.price) return;

            if (decoded.id === 'USDINR=X') {
              if (decoded.price > 60 && decoded.price < 130) {
                this.usdInr = Number(decoded.price.toFixed(4));
              }
              return;
            }

            const mappedSymbols = this.yahooToSymbols.get(decoded.id) || [];
            const interval = getActiveInterval();
            for (const sym of mappedSymbols) {
              const inst = INSTRUMENTS[sym];
              if (!inst) continue;

              const rawPrice =
                inst.exchange === 'MCX'
                  ? convertToMcxInr(inst, decoded.price, this.usdInr, this.mcxCustomBasis)
                  : decoded.price;

              const livePrice = Number(
                (Math.round(rawPrice / inst.tickSize) * inst.tickSize).toFixed(2)
              );
              const tsSec = decoded.time
                ? Math.floor(decoded.time / 1000)
                : Math.floor(Date.now() / 1000);

              this.applyLivePriceTick(
                sym,
                interval,
                livePrice,
                tsSec,
                inst.exchange === 'MCX' ? 'YAHOO_WS_MCX_REALTIME' : 'YAHOO_WS_REALTIME'
              );

              if (this.onLiveTickCallback) {
                this.onLiveTickCallback(sym, livePrice);
              }
            }
          } catch {
            // Ignore malformed protobuf frame
          }
        });

        ws.on('close', () => {
          this.yahooWsConnected = false;
          setTimeout(connect, 4000);
        });

        ws.on('error', () => {
          this.yahooWsConnected = false;
        });
      } catch {
        this.yahooWsConnected = false;
        setTimeout(connect, 5000);
      }
    };

    connect();
  }



  /**
   * Updates the active candle series and quote map immediately when a real-time price tick arrives.
   */
  // applyLivePriceTick(symbol, interval, livePrice, tsSec = Math.floor(Date.now() / 1000), source = 'LIVE') {
  //   const inst = INSTRUMENTS[symbol];
  //   if (!inst || !livePrice || livePrice <= 0) return;

  //   const { stepSec } = this.mapIntervalAndRange(interval);
  //   const cacheKey = `${symbol}:${interval}`;
  //   const series = this.candles.get(cacheKey);
  //   const bucketTs = tsSec - (tsSec % stepSec);

  //   if (series && series.length > 0) {
  //     const last = series[series.length - 1];
  //     if (bucketTs > last.time) {
  //       series.push({
  //         time: bucketTs,
  //         open: livePrice,
  //         high: livePrice,
  //         low: livePrice,
  //         close: livePrice,
  //         volume: last.volume || 500,
  //       });
  //       if (series.length > 400) series.shift();
  //     } else {
  //       last.close = livePrice;
  //       last.high = Number(Math.max(last.high, livePrice).toFixed(2));
  //       last.low = Number(Math.min(last.low, livePrice).toFixed(2));
  //     }
  //   }

  //   const prevQuote = this.quotes.get(symbol);
  //   const prevClose = prevQuote?.prevClose || livePrice;
  //   const change = livePrice - prevClose;
  //   const changePct = prevClose ? (change / prevClose) * 100 : 0;

  //   this.quotes.set(symbol, {
  //     symbol,
  //     price: livePrice,
  //     prevClose: Number(prevClose.toFixed(2)),
  //     open: prevQuote?.open || livePrice,
  //     high: Math.max(prevQuote?.high || livePrice, livePrice),
  //     low: Math.min(prevQuote?.low || livePrice, livePrice),
  //     change: Number(change.toFixed(2)),
  //     changePct: Number(changePct.toFixed(2)),
  //     source,
  //     marketOpen: isMarketOpen(inst),
  //     updatedAt: Date.now(),
  //   });
  // }

  // async fetchJsonWithTimeout(url, headers = {}, timeoutMs = 5000) {
  //   const controller = new AbortController();
  //   const timer = setTimeout(() => controller.abort(), timeoutMs);
  //   try {
  //     const res = await fetch(url, {
  //       headers: {
  //         'User-Agent': USER_AGENT,
  //         Accept: 'application/json, text/plain, */*',
  //         'Accept-Language': 'en-US,en;q=0.9',
  //         ...headers,
  //       },
  //       signal: controller.signal,
  //     });
  //     if (!res.ok) throw new Error(`HTTP ${res.status}`);
  //     return await res.json();
  //   } finally {
  //     clearTimeout(timer);
  //   }
  // }

  // async refreshUsdInr() {
  //   try {
  //     const data = await this.fetchJsonWithTimeout(
  //       'https://query1.finance.yahoo.com/v8/finance/chart/USDINR=X?interval=1m&range=1d'
  //     );
  //     const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice;
  //     if (price && price > 60 && price < 130) {
  //       this.usdInr = Number(price.toFixed(4));
  //     }
  //   } catch {
  //     // Keep last known USD/INR
  //   }
  //   return this.usdInr;
  // }

  // /**
  //  * Fast direct quote poll for BSE SENSEX official API + Yahoo regularMarketPrice
  //  */
  // async fetchFastLiveQuote(symbol, interval = '5m') {
  //   const inst = INSTRUMENTS[symbol];
  //   if (!inst) return null;

  //   if (symbol === 'SENSEX') {
  //     try {
  //       const bse = await this.fetchJsonWithTimeout(
  //         'https://api.bseindia.com/BseIndiaAPI/api/GetSensexDataN/w?code=16',
  //         { Referer: 'https://www.bseindia.com/' },
  //         3500
  //       );
  //       const price = Number(String(bse?.CurrValue || '').replace(/,/g, ''));
  //       const prevClose = Number(String(bse?.Prev_Close || '').replace(/,/g, ''));
  //       if (price > 1000) {
  //         if (prevClose > 1000) {
  //           const existing = this.quotes.get(symbol);
  //           if (existing) existing.prevClose = prevClose;
  //         }
  //         this.applyLivePriceTick(symbol, interval, price, Math.floor(Date.now() / 1000), 'BSE_LIVE_API');
  //         return this.quotes.get(symbol);
  //       }
  //     } catch {
  //       // Fallback to Yahoo
  //     }
  //   }

  //   try {
  //     const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
  //       inst.yahooSymbol
  //     )}?interval=1m&range=1d`;
  //     const json = await this.fetchJsonWithTimeout(url, {}, 4000);
  //     const meta = json?.chart?.result?.[0]?.meta;
  //     let price = meta?.regularMarketPrice;
  //     if (price) {
  //       if (inst.exchange === 'MCX') {
  //         price = convertToMcxInr(inst, price, this.usdInr, this.mcxCustomBasis);
  //       }
  //       const rounded = Number((Math.round(price / inst.tickSize) * inst.tickSize).toFixed(2));
  //       this.applyLivePriceTick(
  //         symbol,
  //         interval,
  //         rounded,
  //         meta?.regularMarketTime || Math.floor(Date.now() / 1000),
  //         inst.exchange === 'MCX' ? 'YAHOO_MCX_LIVE' : 'YAHOO_LIVE'
  //       );
  //       return this.quotes.get(symbol);
  //     }
  //   } catch {
  //     // Keep existing quote
  //   }
  //   return this.quotes.get(symbol);
  // }

  // mapIntervalAndRange(interval = '5m') {
  //   switch (interval) {
  //     case '1m':
  //       return { interval: '1m', range: '1d', stepSec: 60 };
  //     case '5m':
  //       return { interval: '5m', range: '5d', stepSec: 300 };
  //     case '15m':
  //       return { interval: '15m', range: '1mo', stepSec: 900 };
  //     case '1h':
  //       return { interval: '60m', range: '1mo', stepSec: 3600 };
  //     case '1d':
  //       return { interval: '1d', range: '6mo', stepSec: 86400 };
  //     default:
  //       return { interval: '5m', range: '5d', stepSec: 300 };
  //   }
  // }

    /**
   * Updates the active candle series and quote map immediately when a real-time price tick arrives.
   */
  applyLivePriceTick(symbol, interval, livePrice, tsSec = Math.floor(Date.now() / 1000), source = 'LIVE') {
    const inst = INSTRUMENTS[symbol];
    if (!inst || !livePrice || livePrice <= 0) return;

    const { stepSec } = this.mapIntervalAndRange(interval);
    const cacheKey = `${symbol}:${interval}`;
    const series = this.candles.get(cacheKey);
    const bucketTs = tsSec - (tsSec % stepSec);

    if (series && series.length > 0) {
      const last = series[series.length - 1];
      if (bucketTs > last.time) {
        series.push({
          time: bucketTs,
          open: livePrice,
          high: livePrice,
          low: livePrice,
          close: livePrice,
          volume: last.volume || 500,
        });
        if (series.length > 400) series.shift();
      } else {
        last.close = livePrice;
        last.high = Number(Math.max(last.high, livePrice).toFixed(2));
        last.low = Number(Math.min(last.low, livePrice).toFixed(2));
      }
    }

    const prevQuote = this.quotes.get(symbol);
    const prevClose = prevQuote?.prevClose || livePrice;
    const change = livePrice - prevClose;
    const changePct = prevClose ? (change / prevClose) * 100 : 0;

    this.quotes.set(symbol, {
      symbol,
      price: livePrice,
      prevClose: Number(prevClose.toFixed(2)),
      open: prevQuote?.open || livePrice,
      high: Math.max(prevQuote?.high || livePrice, livePrice),
      low: Math.min(prevQuote?.low || livePrice, livePrice),
      change: Number(change.toFixed(2)),
      changePct: Number(changePct.toFixed(2)),
      source,
      marketOpen: isMarketOpen(inst),
      updatedAt: Date.now(),
    });
  }

  async fetchJsonWithTimeout(url, headers = {}, timeoutMs = 5000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
          ...headers,
        },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async refreshUsdInr() {
    if (this.flattradeConnected) return this.usdInr;
    try {
      const data = await this.fetchJsonWithTimeout(
        'https://query1.finance.yahoo.com/v8/finance/chart/USDINR=X?interval=1m&range=1d'
      );
      const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice;
      if (price && price > 60 && price < 130) {
        this.usdInr = Number(price.toFixed(4));
      }
    } catch {
      // Keep last known USD/INR
    }
    return this.usdInr;
  }

  /**
   * Fast direct quote poll: uses Flattrade live feed/GetQuotes when active,
   * otherwise falls back to BSE SENSEX official API + Yahoo regularMarketPrice.
   */
  async fetchFastLiveQuote(symbol, interval = '5m') {
    const inst = INSTRUMENTS[symbol];
    if (!inst) return null;

    if (this.flattradeConnected && flattradeFeed.isReady) {
      const existing = this.quotes.get(symbol);
      // If WebSocket delivered a tick within the last 10s, return it immediately
      if (existing && Date.now() - existing.updatedAt < 2000) {
        existing.marketOpen = isMarketOpen(inst);
        return existing;
      }
      // Otherwise poll GetQuotes snapshot from Flattrade REST API
      if (inst.flattrade?.exch && inst.flattrade?.token) {
        try {
          const snap = await fetchFlattradeQuote({
            userId: flattradeFeed.creds.userId,
            token: flattradeFeed.token,
            exch: inst.flattrade.exch,
            tokenCode: inst.flattrade.token,
          });
          if (snap?.ltp) {
              const rounded = Number((Math.round(snap.ltp / inst.tickSize) * inst.tickSize).toFixed(2));
              if (snap.prevClose && existing) existing.prevClose = Number(snap.prevClose.toFixed(2));
              this.applyLivePriceTick(
                symbol,
                interval,
                rounded,
                Math.floor(Date.now() / 1000),
                `FLATTRADE_${inst.exchange}_POLL`
              );
              return this.quotes.get(symbol);
            }

        } catch {
          // Keep existing Flattrade quote if transient network hiccup
        }
      }
      if (existing) return existing;
    }

    if (symbol === 'SENSEX') {
      try {
        const bse = await this.fetchJsonWithTimeout(
          'https://api.bseindia.com/BseIndiaAPI/api/GetSensexDataN/w?code=16',
          { Referer: 'https://www.bseindia.com/' },
          3500
        );
        const price = Number(String(bse?.CurrValue || '').replace(/,/g, ''));
        const prevClose = Number(String(bse?.Prev_Close || '').replace(/,/g, ''));
        if (price > 1000) {
          if (prevClose > 1000) {
            const existing = this.quotes.get(symbol);
            if (existing) existing.prevClose = prevClose;
          }
          this.applyLivePriceTick(symbol, interval, price, Math.floor(Date.now() / 1000), 'BSE_LIVE_API');
          return this.quotes.get(symbol);
        }
      } catch {
        // Fallback to Yahoo
      }
    }

    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        inst.yahooSymbol
      )}?interval=1m&range=1d`;
      const json = await this.fetchJsonWithTimeout(url, {}, 4000);
      const meta = json?.chart?.result?.[0]?.meta;
      let price = meta?.regularMarketPrice;
      if (price) {
        if (inst.exchange === 'MCX') {
          price = convertToMcxInr(inst, price, this.usdInr, this.mcxCustomBasis);
        }
        const rounded = Number((Math.round(price / inst.tickSize) * inst.tickSize).toFixed(2));
        this.applyLivePriceTick(
          symbol,
          interval,
          rounded,
          meta?.regularMarketTime || Math.floor(Date.now() / 1000),
          inst.exchange === 'MCX' ? 'YAHOO_MCX_LIVE' : 'YAHOO_LIVE'
        );
        return this.quotes.get(symbol);
      }
    } catch {
      // Keep existing quote
    }
    return this.quotes.get(symbol);
  }

  mapIntervalAndRange(interval = '5m') {
    switch (interval) {
      case '1m':
        return { interval: '1m', range: '1d', stepSec: 60 };
      case '5m':
        return { interval: '5m', range: '5d', stepSec: 300 };
      case '15m':
        return { interval: '15m', range: '1mo', stepSec: 900 };
      case '1h':
        return { interval: '60m', range: '1mo', stepSec: 3600 };
      case '1d':
        return { interval: '1d', range: '6mo', stepSec: 86400 };
      default:
        return { interval: '5m', range: '5d', stepSec: 300 };
    }
  }

  // async fetchCandles(symbol, interval = '5m', forceRefresh = false) {
  //   const inst = INSTRUMENTS[symbol];
  //   if (!inst) throw new Error(`Unknown symbol: ${symbol}`);

  //   const cacheKey = `${symbol}:${interval}`;
  //   if (!forceRefresh && this.candles.has(cacheKey)) {
  //     const existing = this.candles.get(cacheKey);
  //     if (existing.length > 0) return existing;
  //   }

  //   if (inst.exchange === 'MCX') {
  //     await this.refreshUsdInr();
  //   }

  //   const { interval: yInt, range, stepSec } = this.mapIntervalAndRange(interval);
  //   let parsed = [];
  //   let source = 'YAHOO_LIVE';

  //   try {
  //     const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
  //       inst.yahooSymbol
  //     )}?interval=${yInt}&range=${range}`;
  //     const json = await this.fetchJsonWithTimeout(url);
  //     const res = json?.chart?.result?.[0];
  //     const timestamps = res?.timestamp || [];
  //     const quote = res?.indicators?.quote?.[0] || {};
  //     const meta = res?.meta || {};
  //     const metaPrevClose = meta.chartPreviousClose || meta.previousClose;

  //     for (let i = 0; i < timestamps.length; i++) {
  //       let o = quote.open?.[i];
  //       let h = quote.high?.[i];
  //       let l = quote.low?.[i];
  //       let c = quote.close?.[i];
  //       const v = quote.volume?.[i] ?? Math.round(1500 + Math.random() * 8000);
  //       if (o == null || h == null || l == null || c == null) continue;

  //       if (inst.exchange === 'MCX') {
  //         o = convertToMcxInr(inst, o, this.usdInr, this.mcxCustomBasis);
  //         h = convertToMcxInr(inst, h, this.usdInr, this.mcxCustomBasis);
  //         l = convertToMcxInr(inst, l, this.usdInr, this.mcxCustomBasis);
  //         c = convertToMcxInr(inst, c, this.usdInr, this.mcxCustomBasis);
  //       }

  //       parsed.push({
  //         time: timestamps[i],
  //         open: Number(o.toFixed(2)),
  //         high: Number(h.toFixed(2)),
  //         low: Number(l.toFixed(2)),
  //         close: Number(c.toFixed(2)),
  //         volume: Math.max(100, Math.round(v)),
  //       });
  //     }

  //     if (parsed.length > 10) {
  //       let liveSpot = meta.regularMarketPrice || parsed[parsed.length - 1].close;
  //       if (inst.exchange === 'MCX' && meta.regularMarketPrice) {
  //         liveSpot = convertToMcxInr(inst, meta.regularMarketPrice, this.usdInr, this.mcxCustomBasis);
  //       }
  //       liveSpot = Number(liveSpot.toFixed(2));
  //       const lastBar = parsed[parsed.length - 1];
  //       lastBar.close = liveSpot;
  //       lastBar.high = Number(Math.max(lastBar.high, liveSpot).toFixed(2));
  //       lastBar.low = Number(Math.min(lastBar.low, liveSpot).toFixed(2));

  //       let prevClose = metaPrevClose || parsed[Math.max(0, parsed.length - 2)].close;
  //       if (inst.exchange === 'MCX' && metaPrevClose) {
  //         prevClose = convertToMcxInr(inst, metaPrevClose, this.usdInr, this.mcxCustomBasis);
  //       }
  //       const change = liveSpot - prevClose;
  //       const changePct = prevClose ? (change / prevClose) * 100 : 0;

  //       this.quotes.set(symbol, {
  //         symbol,
  //         price: liveSpot,
  //         prevClose: Number(prevClose.toFixed(2)),
  //         open: parsed[0].open,
  //         high: Math.max(...parsed.slice(-40).map((x) => x.high)),
  //         low: Math.min(...parsed.slice(-40).map((x) => x.low)),
  //         change: Number(change.toFixed(2)),
  //         changePct: Number(changePct.toFixed(2)),
  //         source: inst.exchange === 'MCX' ? 'YAHOO_MCX_LIVE' : 'YAHOO_LIVE',
  //         marketOpen: isMarketOpen(inst),
  //         updatedAt: Date.now(),
  //       });
  //     }
  //   } catch {
  //     source = 'SYNTHETIC_FALLBACK';
  //   }

  //   if (parsed.length < 40) {
  //     parsed = this.generateFallbackCandles(inst, stepSec, 180);
  //     const last = parsed[parsed.length - 1];
  //     const prevClose = parsed[parsed.length - 25]?.close ?? parsed[0].open;
  //     this.quotes.set(symbol, {
  //       symbol,
  //       price: last.close,
  //       prevClose: Number(prevClose.toFixed(2)),
  //       open: parsed[0].open,
  //       high: Math.max(...parsed.slice(-40).map((x) => x.high)),
  //       low: Math.min(...parsed.slice(-40).map((x) => x.low)),
  //       change: Number((last.close - prevClose).toFixed(2)),
  //       changePct: Number((((last.close - prevClose) / prevClose) * 100).toFixed(2)),
  //       source,
  //       marketOpen: isMarketOpen(inst),
  //       updatedAt: Date.now(),
  //     });
  //   }

  //   const deduped = [];
  //   let lastTs = 0;
  //   for (const bar of parsed) {
  //     if (bar.time > lastTs) {
  //       deduped.push(bar);
  //       lastTs = bar.time;
  //     }
  //   }

  //   this.candles.set(cacheKey, deduped);
  //   return deduped;
  // }

    async fetchCandles(symbol, interval = '5m', forceRefresh = false) {
    const inst = INSTRUMENTS[symbol];
    if (!inst) throw new Error(`Unknown symbol: ${symbol}`);

    const cacheKey = `${symbol}:${interval}`;
    if (!forceRefresh && this.candles.has(cacheKey)) {
      const existing = this.candles.get(cacheKey);
      if (existing.length > 0) return existing;
    }

    const { interval: yInt, range, stepSec } = this.mapIntervalAndRange(interval);
    let parsed = [];
    let source = 'YAHOO_LIVE';

    // 1. Primary: Fetch historical/intraday candles from Flattrade Pi API (TPSeries)
    if (this.flattradeConnected && flattradeFeed.isReady && inst.flattrade?.token) {
      try {
        const daysMap = { '1m': 3, '5m': 10, '15m': 25, '1h': 45, '1d': 180 };
        const days = daysMap[interval] || 10;
        const ftBars = await flattradeFeed.getCandles(symbol, interval, days);

        if (Array.isArray(ftBars) && ftBars.length > 10) {
          parsed = ftBars.map((b) => ({
            time: b.time,
            open: Number(b.open.toFixed(2)),
            high: Number(b.high.toFixed(2)),
            low: Number(b.low.toFixed(2)),
            close: Number(b.close.toFixed(2)),
            volume: Math.max(100, Math.round(b.volume || 500)),
          }));
          source = `FLATTRADE_${inst.exchange}_LIVE`;

          const liveTick = flattradeFeed.getTick(symbol);
          const liveSpot = Number(
            (liveTick?.ltp || parsed[parsed.length - 1].close).toFixed(2)
          );
          const lastBar = parsed[parsed.length - 1];
          lastBar.close = liveSpot;
          lastBar.high = Number(Math.max(lastBar.high, liveSpot).toFixed(2));
          lastBar.low = Number(Math.min(lastBar.low, liveSpot).toFixed(2));

          const existingQuote = this.quotes.get(symbol);
          const prevClose =
            existingQuote?.prevClose ||
            liveTick?.prevClose ||
            parsed[Math.max(0, parsed.length - 2)].close;
          const change = liveSpot - prevClose;
          const changePct = prevClose ? (change / prevClose) * 100 : 0;

          this.quotes.set(symbol, {
            symbol,
            price: liveSpot,
            prevClose: Number(prevClose.toFixed(2)),
            open: existingQuote?.open || parsed[0].open,
            high: Math.max(...parsed.slice(-40).map((x) => x.high)),
            low: Math.min(...parsed.slice(-40).map((x) => x.low)),
            change: Number(change.toFixed(2)),
            changePct: Number(changePct.toFixed(2)),
            source,
            marketOpen: isMarketOpen(inst),
            updatedAt: Date.now(),
          });
        }
      } catch (err) {
        console.warn(`[Flattrade] TPSeries failed for ${symbol} (${interval}):`, err.message);
      }
    }

    // 2. Fallback: Yahoo Finance v8 historical chart (used locally on Windows or if TPSeries empty)
    if (parsed.length < 10) {
      if (inst.exchange === 'MCX') {
        await this.refreshUsdInr();
      }

      try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
          inst.yahooSymbol
        )}?interval=${yInt}&range=${range}`;
        const json = await this.fetchJsonWithTimeout(url);
        const res = json?.chart?.result?.[0];
        const timestamps = res?.timestamp || [];
        const quote = res?.indicators?.quote?.[0] || {};
        const meta = res?.meta || {};
        const metaPrevClose = meta.chartPreviousClose || meta.previousClose;

        for (let i = 0; i < timestamps.length; i++) {
          let o = quote.open?.[i];
          let h = quote.high?.[i];
          let l = quote.low?.[i];
          let c = quote.close?.[i];
          const v = quote.volume?.[i] ?? Math.round(1500 + Math.random() * 8000);
          if (o == null || h == null || l == null || c == null) continue;

          if (inst.exchange === 'MCX') {
            o = convertToMcxInr(inst, o, this.usdInr, this.mcxCustomBasis);
            h = convertToMcxInr(inst, h, this.usdInr, this.mcxCustomBasis);
            l = convertToMcxInr(inst, l, this.usdInr, this.mcxCustomBasis);
            c = convertToMcxInr(inst, c, this.usdInr, this.mcxCustomBasis);
          }

          parsed.push({
            time: timestamps[i],
            open: Number(o.toFixed(2)),
            high: Number(h.toFixed(2)),
            low: Number(l.toFixed(2)),
            close: Number(c.toFixed(2)),
            volume: Math.max(100, Math.round(v)),
          });
        }

        if (parsed.length > 10) {
          let liveSpot = meta.regularMarketPrice || parsed[parsed.length - 1].close;
          if (inst.exchange === 'MCX' && meta.regularMarketPrice) {
            liveSpot = convertToMcxInr(inst, meta.regularMarketPrice, this.usdInr, this.mcxCustomBasis);
          }
          liveSpot = Number(liveSpot.toFixed(2));
          const lastBar = parsed[parsed.length - 1];
          lastBar.close = liveSpot;
          lastBar.high = Number(Math.max(lastBar.high, liveSpot).toFixed(2));
          lastBar.low = Number(Math.min(lastBar.low, liveSpot).toFixed(2));

          let prevClose = metaPrevClose || parsed[Math.max(0, parsed.length - 2)].close;
          if (inst.exchange === 'MCX' && metaPrevClose) {
            prevClose = convertToMcxInr(inst, metaPrevClose, this.usdInr, this.mcxCustomBasis);
          }
          const change = liveSpot - prevClose;
          const changePct = prevClose ? (change / prevClose) * 100 : 0;

          this.quotes.set(symbol, {
            symbol,
            price: liveSpot,
            prevClose: Number(prevClose.toFixed(2)),
            open: parsed[0].open,
            high: Math.max(...parsed.slice(-40).map((x) => x.high)),
            low: Math.min(...parsed.slice(-40).map((x) => x.low)),
            change: Number(change.toFixed(2)),
            changePct: Number(changePct.toFixed(2)),
            source: inst.exchange === 'MCX' ? 'YAHOO_MCX_LIVE' : 'YAHOO_LIVE',
            marketOpen: isMarketOpen(inst),
            updatedAt: Date.now(),
          });
        }
      } catch {
        source = 'SYNTHETIC_FALLBACK';
      }
    }

    if (parsed.length < 40) {
      parsed = this.generateFallbackCandles(inst, stepSec, 180);
      const last = parsed[parsed.length - 1];
      const prevClose = parsed[parsed.length - 25]?.close ?? parsed[0].open;
      this.quotes.set(symbol, {
        symbol,
        price: last.close,
        prevClose: Number(prevClose.toFixed(2)),
        open: parsed[0].open,
        high: Math.max(...parsed.slice(-40).map((x) => x.high)),
        low: Math.min(...parsed.slice(-40).map((x) => x.low)),
        change: Number((last.close - prevClose).toFixed(2)),
        changePct: Number((((last.close - prevClose) / prevClose) * 100).toFixed(2)),
        source,
        marketOpen: isMarketOpen(inst),
        updatedAt: Date.now(),
      });
    }

    const deduped = [];
    let lastTs = 0;
    for (const bar of parsed) {
      if (bar.time > lastTs) {
        deduped.push(bar);
        lastTs = bar.time;
      }
    }

    this.candles.set(cacheKey, deduped);
    return deduped;
  }


  generateFallbackCandles(inst, stepSec = 300, count = 180) {
    const nowSec = Math.floor(Date.now() / 1000);
    const alignedEnd = nowSec - (nowSec % stepSec);
    let price = inst.fallbackPrice * (0.996 + Math.random() * 0.008);
    const volPerBar = (inst.baseVolatility / Math.sqrt(252 * 75)) * Math.sqrt(stepSec / 300);
    const bars = [];

    for (let i = count; i >= 0; i--) {
      const time = alignedEnd - i * stepSec;
      const wave = Math.sin(i / 14) * 0.0005;
      const drift = wave + (Math.random() - 0.5) * volPerBar * 1.4;
      const open = price;
      const close = Math.max(inst.tickSize * 5, open * (1 + drift));
      const wickUp = Math.abs(Math.random() * volPerBar * open * 0.7);
      const wickDown = Math.abs(Math.random() * volPerBar * open * 0.7);
      price = close;
      bars.push({
        time,
        open: Number(open.toFixed(2)),
        high: Number((Math.max(open, close) + wickUp).toFixed(2)),
        low: Number((Math.min(open, close) - wickDown).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: Math.round(1200 + Math.random() * 14000),
      });
    }
    return bars;
  }

  /**
   * Bounded realistic simulation tick (only used when user explicitly selects 24/7 Simulator Mode).
   */
  simulateTick(symbol, interval = '5m', impulseBias = 0) {
    const inst = INSTRUMENTS[symbol];
    if (!inst) return null;
    const cacheKey = `${symbol}:${interval}`;
    let series = this.candles.get(cacheKey);
    if (!series || series.length === 0) {
      series = this.generateFallbackCandles(inst, this.mapIntervalAndRange(interval).stepSec, 180);
      this.candles.set(cacheKey, series);
    }

    const { stepSec } = this.mapIntervalAndRange(interval);
    const lastBar = series[series.length - 1];
    const nowSec = Math.floor(Date.now() / 1000);
    const currentBucket = nowSec - (nowSec % stepSec);

    const prevQuote = this.quotes.get(symbol);
    const anchor = prevQuote?.prevClose || series[Math.max(0, series.length - 25)].close;
    const distFromAnchor = (lastBar.close - anchor) / anchor;

    let sim = this.simState.get(symbol);
    if (!sim || Math.random() < 0.06) {
      // Mean-reverting regime bias so simulated price stays within realistic intraday +/-2.5% bounds
      const revertBias = -distFromAnchor * 0.015;
      sim = {
        trendBias: revertBias + (Math.random() - 0.5) * 0.00022,
      };
      this.simState.set(symbol, sim);
    }

    const tickVol = (inst.baseVolatility / Math.sqrt(252 * 75 * 18)) * 0.9;
    const shock = (Math.random() - 0.5) * 2 * tickVol + sim.trendBias + impulseBias;
    const rawNewPrice = lastBar.close * (1 + shock);
    const newPrice = Number(
      Math.max(inst.tickSize * 10, Math.round(rawNewPrice / inst.tickSize) * inst.tickSize).toFixed(2)
    );

    if (currentBucket > lastBar.time) {
      const newBar = {
        time: currentBucket,
        open: lastBar.close,
        high: Math.max(lastBar.close, newPrice),
        low: Math.min(lastBar.close, newPrice),
        close: newPrice,
        volume: Math.round(600 + Math.random() * 2500),
      };
      series.push(newBar);
      if (series.length > 350) series.shift();
    } else {
      lastBar.close = newPrice;
      lastBar.high = Math.max(lastBar.high, newPrice);
      lastBar.low = Math.min(lastBar.low, newPrice);
      lastBar.volume += Math.round(80 + Math.random() * 400);
    }

    const change = newPrice - anchor;
    const changePct = anchor ? (change / anchor) * 100 : 0;

    const quote = {
      symbol,
      price: newPrice,
      prevClose: Number(anchor.toFixed(2)),
      open: prevQuote?.open || series[0].open,
      high: Math.max(prevQuote?.high || newPrice, newPrice),
      low: Math.min(prevQuote?.low || newPrice, newPrice),
      change: Number(change.toFixed(2)),
      changePct: Number(changePct.toFixed(2)),
      source: 'SIMULATED_TICK',
      marketOpen: isMarketOpen(inst),
      updatedAt: Date.now(),
    };
    this.quotes.set(symbol, quote);
    return { quote, latestBar: series[series.length - 1] };
  }

  async fetchNseOptionChain(symbol) {
    const inst = INSTRUMENTS[symbol];
    if (!inst) return null;

    const optionChainTsym = inst.flattrade?.optTsym || inst.flattrade?.derivTsym;

    // 1. Live Flattrade Option Chain for NSE (NFO), BSE (BFO), and MCX
    if (this.flattradeConnected && flattradeFeed.isReady && optionChainTsym) {
      const cached = this.nseOptionCache.get(symbol);
      if (cached && Date.now() - cached.fetchedAt < 2500) {
        return cached.rowsMap;
      }

      const spotPrice = this.quotes.get(symbol)?.price || inst.fallbackPrice;
      try {
        const contracts = await fetchFlattradeOptionChain({
          userId: flattradeFeed.creds.userId,
          token: flattradeFeed.token,
          exch: inst.derivativeExch,
          tsym: optionChainTsym,
          spotPrice,
          strikeStep: inst.strikeStep,
          count: 10,
        });

        if (Array.isArray(contracts) && contracts.length > 0) {
          const rowsMap = new Map();
          for (const c of contracts) {
            if (!c.strikePrice || !c.lastPrice) continue;
            if (c.expiryDate) {
              inst.dynamicOptionExpiry = c.expiryDate;
            }
            const row = rowsMap.get(c.strikePrice) || {
              strikePrice: c.strikePrice,
              expiryDate: c.expiryDate,
            };
            row[c.optionType] = {
              token: c.token,
              tsym: c.tsym,
              lastPrice: c.lastPrice,
              openInterest: c.openInterest,
              changeinOpenInterest: c.changeinOpenInterest,
              totalTradedVolume: c.totalTradedVolume,
              bidprice: c.bidprice,
              askPrice: c.askPrice,
              impliedVolatility: 0,
            };
            rowsMap.set(c.strikePrice, row);
          }

          if (rowsMap.size > 0) {
            this.nseOptionCache.set(symbol, { rowsMap, fetchedAt: Date.now() });
            return rowsMap;
          }
        }
      } catch (err) {
        console.warn(`[Flattrade] GetOptionChain failed for ${symbol}:`, err.message);
      }
    }

    // 2. Fallback: NSE public option chain (when running locally without Flattrade .env)
    if (!inst.nseOptionSymbol) return null;

    const cached = this.nseOptionCache.get(symbol);
    if (cached && Date.now() - cached.fetchedAt < 20000) {
      return cached.rowsMap;
    }

    try {
      if (!this.nseCookies || Date.now() - this.nseCookieTime > 180000) {
        const homeRes = await fetch('https://www.nseindia.com', {
          headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        });
        const setCookie = homeRes.headers.getSetCookie?.() || [];
        if (setCookie.length > 0) {
          this.nseCookies = setCookie.map((c) => c.split(';')[0]).join('; ');
          this.nseCookieTime = Date.now();
        }
      }

      const apiRes = await fetch(
        `https://nseindia.com{inst.nseOptionSymbol}`,
        {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'application/json',
            Referer: 'https://nseindia.com',
            ...(this.nseCookies ? { Cookie: this.nseCookies } : {}),
          },
        }
      );

      if (!apiRes.ok) return null;
      const json = await apiRes.json();
      const records = json?.records?.data || [];
      const rowsMap = new Map();
      for (const rec of records) {
        if (rec.strikePrice) {
          rowsMap.set(rec.strikePrice, rec);
        }
      }
      if (rowsMap.size > 0) {
        this.nseOptionCache.set(symbol, { rowsMap, fetchedAt: Date.now() });
        return rowsMap;
      }
    } catch {
      // Silent fallback to Black-Scholes option chain
    }
    return null;
  }

  async warmupAll(interval = '5m') {
    await this.refreshUsdInr();
    await Promise.allSettled(INSTRUMENT_LIST.map((inst) => this.fetchCandles(inst.symbol, interval, true)));
  }
}

