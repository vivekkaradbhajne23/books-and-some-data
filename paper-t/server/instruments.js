// /**
//  * Authentic Indian Market Instrument Definitions for NSE, BSE, and MCX.
//  * Lot sizes, strike intervals, tick sizes, and Yahoo Finance / Exchange symbols.
//  */

// export const INSTRUMENTS = {
//   NIFTY: {
//     symbol: 'NIFTY',
//     name: 'NIFTY 50',
//     exchange: 'NSE',
//     segment: 'INDEX',
//     yahooSymbol: '^NSEI',
//     nseOptionSymbol: 'NIFTY',
//     lotSize: 75,
//     strikeStep: 50,
//     tickSize: 0.05,
//     baseVolatility: 0.145,
//     fallbackPrice: 24650,
//     marketHours: { start: '09:15', end: '15:30' },
//     expiryType: 'WEEKLY_THU',
//     unit: 'Index Pts',
//     description: 'NSE Benchmark 50-Stock Index',
//   },
//   BANKNIFTY: {
//     symbol: 'BANKNIFTY',
//     name: 'NIFTY BANK',
//     exchange: 'NSE',
//     segment: 'INDEX',
//     yahooSymbol: '^NSEBANK',
//     nseOptionSymbol: 'BANKNIFTY',
//     lotSize: 30,
//     strikeStep: 100,
//     tickSize: 0.05,
//     baseVolatility: 0.175,
//     fallbackPrice: 52800,
//     marketHours: { start: '09:15', end: '15:30' },
//     expiryType: 'MONTHLY_THU',
//     unit: 'Index Pts',
//     description: 'NSE Banking Sector Index',
//   },
//   SENSEX: {
//     symbol: 'SENSEX',
//     name: 'BSE SENSEX',
//     exchange: 'BSE',
//     segment: 'INDEX',
//     yahooSymbol: '^BSESN',
//     nseOptionSymbol: null,
//     lotSize: 20,
//     strikeStep: 100,
//     tickSize: 0.05,
//     baseVolatility: 0.142,
//     fallbackPrice: 81400,
//     marketHours: { start: '09:15', end: '15:30' },
//     expiryType: 'WEEKLY_TUE',
//     unit: 'Index Pts',
//     description: 'BSE 30-Stock Benchmark Index',
//   },
//   CRUDEOIL: {
//     symbol: 'CRUDEOIL',
//     name: 'MCX CRUDE OIL',
//     exchange: 'MCX',
//     segment: 'COMMODITY',
//     yahooSymbol: 'CL=F',
//     mcxMultiplier: 'USD_INR',
//     lotSize: 100,
//     strikeStep: 50,
//     tickSize: 1.0,
//     baseVolatility: 0.32,
//     fallbackPrice: 5950,
//     marketHours: { start: '09:00', end: '23:30' },
//     expiryType: 'MONTHLY_19',
//     unit: '₹ / Barrel',
//     description: 'MCX Crude Oil Futures & Options (100 Barrels)',
//   },
//   GOLD: {
//     symbol: 'GOLD',
//     name: 'MCX GOLD (10g)',
//     exchange: 'MCX',
//     segment: 'COMMODITY',
//     yahooSymbol: 'GC=F',
//     mcxMultiplier: 'GOLD_10G',
//     lotSize: 100,
//     strikeStep: 100,
//     tickSize: 1.0,
//     baseVolatility: 0.16,
//     fallbackPrice: 77800,
//     marketHours: { start: '09:00', end: '23:30' },
//     expiryType: 'MONTHLY_25',
//     unit: '₹ / 10g',
//     description: 'MCX Gold Standard 10g Quote (1kg Lot = 100x)',
//   },
//   SILVER: {
//     symbol: 'SILVER',
//     name: 'MCX SILVER (1kg)',
//     exchange: 'MCX',
//     segment: 'COMMODITY',
//     yahooSymbol: 'SI=F',
//     mcxMultiplier: 'SILVER_1KG',
//     lotSize: 30,
//     strikeStep: 500,
//     tickSize: 1.0,
//     baseVolatility: 0.25,
//     fallbackPrice: 92400,
//     marketHours: { start: '09:00', end: '23:30' },
//     expiryType: 'MONTHLY_25',
//     unit: '₹ / 1kg',
//     description: 'MCX Silver 1kg Quote (30kg Lot)',
//   },
//   NATURALGAS: {
//     symbol: 'NATURALGAS',
//     name: 'MCX NATURAL GAS',
//     exchange: 'MCX',
//     segment: 'COMMODITY',
//     yahooSymbol: 'NG=F',
//     mcxMultiplier: 'USD_INR',
//     lotSize: 1250,
//     strikeStep: 5,
//     tickSize: 0.1,
//     baseVolatility: 0.48,
//     fallbackPrice: 265,
//     marketHours: { start: '09:00', end: '23:30' },
//     expiryType: 'MONTHLY_25',
//     unit: '₹ / mmBtu',
//     description: 'MCX Natural Gas (1250 mmBtu Lot)',
//   },
//   CRUDEOILM: {
//     symbol: 'CRUDEOILM',
//     name: 'MCX CRUDE OIL MINI',
//     exchange: 'MCX',
//     segment: 'COMMODITY',
//     yahooSymbol: 'CL=F',
//     mcxMultiplier: 'USD_INR',
//     lotSize: 10,
//     strikeStep: 50,
//     tickSize: 1, // Note: Options tickSize is 0.05
//     baseVolatility: 0.35,
//     fallbackPrice: 7633,
//     marketHours: { start: '09:00', end: '23:30' },
//     expiryType: 'MONTHLY_19', // Dec 2026 futures expire on Dec 18 (options 2 business days prior)
//     unit: '₹ / barrel',
//     description: 'MCX Crude Oil Mini (10 Barrels Lot)',
//   },
//   COPPER: {
//     symbol: 'COPPER',
//     name: 'MCX COPPER',
//     exchange: 'MCX',
//     segment: 'COMMODITY',
//     yahooSymbol: 'HG=F',
//     mcxMultiplier: 'COPPER_1KG',
//     lotSize: 2500,
//     strikeStep: 5,
//     tickSize: 0.05,
//     baseVolatility: 0.22,
//     fallbackPrice: 825,
//     marketHours: { start: '09:00', end: '23:30' },
//     expiryType: 'MONTHLY_25',
//     unit: '₹ / 1kg',
//     description: 'MCX Copper (2500 kg Lot)',
//   },
// };

// export const INSTRUMENT_LIST = Object.values(INSTRUMENTS);

// export function convertToMcxInr(instrument, usdPrice, usdInrRate, customBasis = 1.06) {
//   if (!usdPrice || !usdInrRate) return usdPrice;
//   switch (instrument.mcxMultiplier) {
//     case 'USD_INR':
//       return usdPrice * usdInrRate;
//     case 'GOLD_10G':
//       // 1 troy oz = 31.1034768 grams; MCX quotes per 10g + customs/premium basis
//       return (usdPrice / 31.1034768) * 10 * usdInrRate * customBasis;
//     case 'SILVER_1KG':
//       return (usdPrice / 31.1034768) * 1000 * usdInrRate * customBasis;
//     case 'COPPER_1KG':
//       // HG=F is USD per lb -> 1 kg = 2.20462262 lbs
//       return usdPrice * 2.20462262 * usdInrRate * 1.015;
//     default:
//       return usdPrice;
//   }
// }

// export function getIstNow() {
//   const now = new Date();
//   const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
//   return new Date(utcMs + 5.5 * 3600 * 1000);
// }

// export function isMarketOpen(instrument) {
//   const ist = getIstNow();
//   const day = ist.getDay(); // 0=Sun, 6=Sat
//   if (day === 0 || day === 6) return false;
//   const mins = ist.getHours() * 60 + ist.getMinutes();
//   const [sh, sm] = instrument.marketHours.start.split(':').map(Number);
//   const [eh, em] = instrument.marketHours.end.split(':').map(Number);
//   return mins >= sh * 60 + sm && mins <= eh * 60 + em;
// }

// export function getNextExpiryInfo(instrument) {
//   const ist = getIstNow();
//   const target = new Date(ist);
//   target.setHours(15, 30, 0, 0);

//   if (instrument.expiryType === 'WEEKLY_THU' || instrument.expiryType === 'WEEKLY_TUE') {
//     const targetDay = instrument.expiryType === 'WEEKLY_THU' ? 4 : 2;
//     let diff = (targetDay - ist.getDay() + 7) % 7;
//     if (diff === 0 && ist.getTime() > target.getTime()) diff = 7;
//     target.setDate(ist.getDate() + diff);
//   } else if (instrument.expiryType === 'MONTHLY_THU') {
//     // Last Thursday of current or next month
//     const findLastThu = (year, month) => {
//       const d = new Date(year, month + 1, 0, 15, 30, 0, 0);
//       while (d.getDay() !== 4) d.setDate(d.getDate() - 1);
//       return d;
//     };
//     let candidate = findLastThu(ist.getFullYear(), ist.getMonth());
//     if (candidate.getTime() <= ist.getTime()) {
//       candidate = findLastThu(ist.getFullYear(), ist.getMonth() + 1);
//     }
//     target.setTime(candidate.getTime());
//   } else {
//     const dayOfMonth = instrument.expiryType === 'MONTHLY_19' ? 19 : 25;
//     target.setDate(dayOfMonth);
//     target.setHours(23, 30, 0, 0);
//     if (target.getTime() <= ist.getTime()) {
//       target.setMonth(target.getMonth() + 1);
//     }
//     if (target.getDay() === 0) target.setDate(target.getDate() - 2);
//     if (target.getDay() === 6) target.setDate(target.getDate() - 1);
//   }

//   const msLeft = Math.max(target.getTime() - ist.getTime(), 3600 * 1000);
//   const dteDays = Math.max(0.15, msLeft / (24 * 3600 * 1000));
//   const label = target.toLocaleDateString('en-IN', {
//     day: '2-digit',
//     month: 'short',
//     year: '2-digit',
//   });
//   return {
//     expiryLabel: label,
//     dteDays: Number(dteDays.toFixed(2)),
//     yearsToExpiry: Math.max(dteDays / 365, 1 / (365 * 8)),
//   };
// }

/**
 * Dynamic Indian Market Instrument Definitions for NSE, BSE, and MCX.
 * Automatically syncs live Lot Size, Tick Size, Front-Month Token, and Expiry Date
 * from Flattrade Pi API (`SearchScrip` + `GetSecurityInfo`), with safe local fallbacks.
 */

const PI_HOST = 'https://piconnect.flattrade.in/PiConnectAPI';

export const INSTRUMENTS = {
  NIFTY: {
    symbol: 'NIFTY',
    name: 'NIFTY 50',
    exchange: 'NSE',
    derivativeExch: 'NFO',
    segment: 'INDEX',
    flattrade: { exch: 'NSE', token: '26000', derivSearch: 'NIFTY ', derivInst: 'OPTIDX', optInst: 'OPTIDX', derivTsym: null, derivToken: null },
    yahooSymbol: '^NSEI',
    nseOptionSymbol: 'NIFTY',
    lotSize: 65,
    strikeStep: 50,
    tickSize: 0.05,
    baseVolatility: 0.145,
    fallbackPrice: 24650,
    marketHours: { start: '09:15', end: '15:30' },
    expiryType: 'WEEKLY_THU',
    dynamicExpiry: null,
    unit: 'Index Pts',
    description: 'NSE Benchmark 50-Stock Index',
  },
  BANKNIFTY: {
    symbol: 'BANKNIFTY',
    name: 'NIFTY BANK',
    exchange: 'NSE',
    derivativeExch: 'NFO',
    segment: 'INDEX',
    flattrade: { exch: 'NSE', token: '26009', derivSearch: 'BANKNIFTY', derivInst: 'OPTIDX', optInst: 'OPTIDX', derivTsym: null, derivToken: null },
    yahooSymbol: '^NSEBANK',
    nseOptionSymbol: 'BANKNIFTY',
    lotSize: 30,
    strikeStep: 100,
    tickSize: 0.05,
    baseVolatility: 0.175,
    fallbackPrice: 52800,
    marketHours: { start: '09:15', end: '15:30' },
    expiryType: 'MONTHLY_THU',
    dynamicExpiry: null,
    unit: 'Index Pts',
    description: 'NSE Banking Sector Index',
  },
  SENSEX: {
    symbol: 'SENSEX',
    name: 'BSE SENSEX',
    exchange: 'BSE',
    derivativeExch: 'BFO',
    segment: 'INDEX',
    flattrade: { exch: 'BSE', token: '1', derivSearch: 'SENSEX', derivInst: 'OPTIDX', optInst: 'OPTIDX', derivTsym: null, derivToken: null },
    yahooSymbol: '^BSESN',
    nseOptionSymbol: null,
    lotSize: 20,
    strikeStep: 100,
    tickSize: 0.05,
    baseVolatility: 0.142,
    fallbackPrice: 81400,
    marketHours: { start: '09:15', end: '15:30' },
    expiryType: 'WEEKLY_TUE',
    dynamicExpiry: null,
    unit: 'Index Pts',
    description: 'BSE 30-Stock Benchmark Index',
  },
  CRUDEOIL: {
    symbol: 'CRUDEOIL',
    name: 'MCX CRUDE OIL',
    exchange: 'MCX',
    derivativeExch: 'MCX',
    segment: 'COMMODITY',
    flattrade: { exch: 'MCX', token: null, derivSearch: 'CRUDEOIL', derivInst: 'FUTCOM', optInst: 'OPTFUT', derivTsym: null, derivToken: null },
    yahooSymbol: 'CL=F',
    mcxMultiplier: 'USD_INR',
    lotSize: 100,
    strikeStep: 50,
    tickSize: 1.0,
    baseVolatility: 0.32,
    fallbackPrice: 5950,
    marketHours: { start: '09:00', end: '23:30' },
    expiryType: 'MONTHLY_19',
    dynamicExpiry: null,
    unit: '₹ / Barrel',
    description: 'MCX Crude Oil Futures & Options (100 Barrels)',
  },
  CRUDEOILM: {
    symbol: 'CRUDEOILM',
    name: 'MCX CRUDE OIL MINI',
    exchange: 'MCX',
    derivativeExch: 'MCX',
    segment: 'COMMODITY',
    flattrade: { exch: 'MCX', token: null, derivSearch: 'CRUDEOILM', derivInst: 'FUTCOM', optInst: 'OPTFUT', derivTsym: null, derivToken: null },
    yahooSymbol: 'CL=F',
    mcxMultiplier: 'USD_INR',
    lotSize: 10,
    strikeStep: 50,
    tickSize: 1.0,
    baseVolatility: 0.35,
    fallbackPrice: 7633,
    marketHours: { start: '09:00', end: '23:30' },
    expiryType: 'MONTHLY_19',
    dynamicExpiry: null,
    unit: '₹ / barrel',
    description: 'MCX Crude Oil Mini (10 Barrels Lot)',
  },
  NATURALGAS: {
    symbol: 'NATURALGAS',
    name: 'MCX NATURAL GAS',
    exchange: 'MCX',
    derivativeExch: 'MCX',
    segment: 'COMMODITY',
    flattrade: { exch: 'MCX', token: null, derivSearch: 'NATURALGAS', derivInst: 'FUTCOM', optInst: 'OPTFUT', derivTsym: null, derivToken: null },
    yahooSymbol: 'NG=F',
    mcxMultiplier: 'USD_INR',
    lotSize: 1250,
    strikeStep: 5,
    tickSize: 0.1,
    baseVolatility: 0.48,
    fallbackPrice: 265,
    marketHours: { start: '09:00', end: '23:30' },
    expiryType: 'MONTHLY_25',
    dynamicExpiry: null,
    unit: '₹ / mmBtu',
    description: 'MCX Natural Gas (1250 mmBtu Lot)',
  },
  GOLD: {
    symbol: 'GOLD',
    name: 'MCX GOLD (10g)',
    exchange: 'MCX',
    derivativeExch: 'MCX',
    segment: 'COMMODITY',
    flattrade: { exch: 'MCX', token: null, derivSearch: 'GOLD', derivInst: 'FUTCOM', optInst: 'OPTFUT', derivTsym: null, derivToken: null },
    yahooSymbol: 'GC=F',
    mcxMultiplier: 'GOLD_10G',
    lotSize: 100,
    strikeStep: 100,
    tickSize: 1.0,
    baseVolatility: 0.16,
    fallbackPrice: 77800,
    marketHours: { start: '09:00', end: '23:30' },
    expiryType: 'MONTHLY_25',
    dynamicExpiry: null,
    unit: '₹ / 10g',
    description: 'MCX Gold Standard 10g Quote (1kg Lot = 100x)',
  },
  SILVER: {
    symbol: 'SILVER',
    name: 'MCX SILVER (1kg)',
    exchange: 'MCX',
    derivativeExch: 'MCX',
    segment: 'COMMODITY',
    flattrade: { exch: 'MCX', token: null, derivSearch: 'SILVER', derivInst: 'FUTCOM', optInst: 'OPTFUT', derivTsym: null, derivToken: null },
    yahooSymbol: 'SI=F',
    mcxMultiplier: 'SILVER_1KG',
    lotSize: 30,
    strikeStep: 500,
    tickSize: 1.0,
    baseVolatility: 0.25,
    fallbackPrice: 92400,
    marketHours: { start: '09:00', end: '23:30' },
    expiryType: 'MONTHLY_25',
    dynamicExpiry: null,
    unit: '₹ / 1kg',
    description: 'MCX Silver 1kg Quote (30kg Lot)',
  },
  COPPER: {
    symbol: 'COPPER',
    name: 'MCX COPPER',
    exchange: 'MCX',
    derivativeExch: 'MCX',
    segment: 'COMMODITY',
    flattrade: { exch: 'MCX', token: null, derivSearch: 'COPPER', derivInst: 'FUTCOM', optInst: 'OPTFUT', derivTsym: null, derivToken: null },
    yahooSymbol: 'HG=F',
    mcxMultiplier: 'COPPER_1KG',
    lotSize: 2500,
    strikeStep: 5,
    tickSize: 0.05,
    baseVolatility: 0.22,
    fallbackPrice: 825,
    marketHours: { start: '09:00', end: '23:30' },
    expiryType: 'MONTHLY_25',
    dynamicExpiry: null,
    unit: '₹ / 1kg',
    description: 'MCX Copper (2500 kg Lot)',
  },
};


export const INSTRUMENT_LIST = Object.values(INSTRUMENTS);

function parseFlattradeExpiry(exdStr) {
  // Flattrade returns dates like "17-DEC-2026"
  if (!exdStr) return null;
  const [dd, monStr, yyyy] = exdStr.split('-');
  const months = {
    JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
    JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
  };
  const m = months[monStr?.toUpperCase()];
  if (m === undefined || !dd || !yyyy) return null;
  // Set IST market close time (15:30 for NSE/BSE, 23:30 for MCX handled in caller)
  return new Date(Number(yyyy), m, Number(dd), 15, 30, 0, 0);
}

async function postFlattrade(endpoint, jDataObj, jKey) {
  const res = await fetch(`${PI_HOST}/${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: `jData=${JSON.stringify(jDataObj)}&jKey=${jKey}`,
  });
  return res.json();
}



/**
 * Syncs live Lot Size, Tick Size, Expiry Date, and Active Futures Token from Flattrade.
 * Call this once after authenticating with Flattrade.
 */
export async function syncInstrumentsFromFlattrade({ userId, token }) {
  const nowIst = getIstNow();
  const todayMidnight = new Date(nowIst.getFullYear(), nowIst.getMonth(), nowIst.getDate()).getTime();
  const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const curMonth = monthNames[nowIst.getMonth()];

  // Compute upcoming weekly expiry DDMMM string (e.g., "17DEC" for Thu, "15DEC" for Tue)
  const getUpcomingWeeklyTag = (targetDay) => {
    const d = new Date(nowIst);
    d.setHours(15, 30, 0, 0);
    let diff = (targetDay - d.getDay() + 7) % 7;
    if (diff === 0 && nowIst.getTime() > d.getTime()) diff = 7;
    d.setDate(d.getDate() + diff);
    return `${String(d.getDate()).padStart(2, '0')}${monthNames[d.getMonth()]}`;
  };

  for (const inst of INSTRUMENT_LIST) {
    try {
      const cleanSymbol = inst.flattrade.derivSearch.trim();
      let searchText = inst.flattrade.derivSearch;
      if (inst.expiryType === 'WEEKLY_THU') searchText = `${cleanSymbol} ${getUpcomingWeeklyTag(4)}`;
      else if (inst.expiryType === 'WEEKLY_TUE') searchText = `${cleanSymbol} ${getUpcomingWeeklyTag(2)}`;
      else if (inst.segment === 'INDEX') searchText = `${cleanSymbol} ${curMonth}`;

      const searchRes = await postFlattrade(
        'SearchScrip',
        { uid: userId, stext: searchText, exch: inst.derivativeExch },
        token
      );

      if (!searchRes || !Array.isArray(searchRes.values)) continue;

      const candidates = searchRes.values.filter(
        (v) =>
          v.instname === inst.flattrade.derivInst &&
          v.tsym &&
          (v.symname ? v.symname.toUpperCase() === cleanSymbol : new RegExp(`^${cleanSymbol}[0-9]{2}[A-Z]{3}`).test(v.tsym))
      );

      const validContracts = candidates
        .map((c) => ({ ...c, parsedExpiry: parseFlattradeExpiry(c.exd) }))
        .filter((c) => c.parsedExpiry && c.parsedExpiry.getTime() >= todayMidnight)
        .sort((a, b) => a.parsedExpiry - b.parsedExpiry);

      const nearest = validContracts[0];
      if (!nearest) {
        console.warn(`[Instruments] No valid contract found for ${inst.symbol} (search="${searchText}")`);
        continue;
      }

      const info = await postFlattrade(
        'GetSecurityInfo',
        { uid: userId, exch: inst.derivativeExch, token: String(nearest.token) },
        token
      );

      const apiLotSize = Number(info?.ls || nearest.ls);
      const liveTickSize = Number(info?.ti || nearest.ti);
      const liveExpiry = info?.exd || nearest.exd;

      if (inst.symbol === 'GOLD' && apiLotSize === 1) {
        inst.lotSize = 100;
      } else if (apiLotSize > 0) {
        inst.lotSize = apiLotSize;
      }

      if (liveTickSize > 0) inst.tickSize = liveTickSize;
      if (liveExpiry) inst.dynamicExpiry = liveExpiry;

      inst.flattrade.derivTsym = nearest.tsym;

      // For MCX commodities, also resolve the true nearest OPTFUT option contract & expiry
      if (inst.exchange === 'MCX') {
        inst.flattrade.token = String(nearest.token);
        inst.flattrade.tsym = nearest.tsym;

        const optSearch = await postFlattrade(
          'SearchScrip',
          { uid: userId, stext: `${cleanSymbol} ${curMonth}`, exch: 'MCX' },
          token
        );
        const optValid = (optSearch?.values || [])
          .filter(
            (v) =>
              v.instname === 'OPTFUT' &&
              v.tsym &&
              (v.symname ? v.symname.toUpperCase() === cleanSymbol : new RegExp(`^${cleanSymbol}[0-9]{2}[A-Z]{3}`).test(v.tsym))
          )
          .map((c) => ({ ...c, parsedExpiry: parseFlattradeExpiry(c.exd) }))
          .filter((c) => c.parsedExpiry && c.parsedExpiry.getTime() >= todayMidnight)
          .sort((a, b) => a.parsedExpiry - b.parsedExpiry);

        if (optValid[0]) {
          inst.flattrade.optTsym = optValid[0].tsym;
          inst.dynamicOptionExpiry = optValid[0].exd;
        }
      }

      console.log(
        `[Instruments] Synced ${inst.symbol}: token=${inst.flattrade.token}, derivTsym=${inst.flattrade.optTsym || nearest.tsym}, lot=${inst.lotSize}, tick=${inst.tickSize}, expiry=${inst.dynamicOptionExpiry || inst.dynamicExpiry}`
      );
    } catch (err) {
      console.warn(`[Instruments] Failed API sync for ${inst.symbol}, using fallback:`, err.message);
    }
  }
}

export function convertToMcxInr(instrument, usdPrice, usdInrRate, customBasis = 1.06) {
  if (!usdPrice || !usdInrRate) return usdPrice;
  switch (instrument.mcxMultiplier) {
    case 'USD_INR':
      return usdPrice * usdInrRate;
    case 'GOLD_10G':
      return (usdPrice / 31.1034768) * 10 * usdInrRate * customBasis;
    case 'SILVER_1KG':
      return (usdPrice / 31.1034768) * 1000 * usdInrRate * customBasis;
    case 'COPPER_1KG':
      return usdPrice * 2.20462262 * usdInrRate * 1.015;
    default:
      return usdPrice;
  }
}

export function getIstNow() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 3600 * 1000);
}

export function isMarketOpen(instrument) {
  const ist = getIstNow();
  const day = ist.getDay();
  if (day === 0 || day === 6) return false;
  const mins = ist.getHours() * 60 + ist.getMinutes();
  const [sh, sm] = instrument.marketHours.start.split(':').map(Number);
  const [eh, em] = instrument.marketHours.end.split(':').map(Number);
  return mins >= sh * 60 + sm && mins <= eh * 60 + em;
}

export function getNextExpiryInfo(instrument) {
  const ist = getIstNow();
  const closeHour = instrument.exchange === 'MCX' ? 23 : 15;
  let target = null;

  // 1. Prefer live expiry date fetched from Flattrade API
  if (instrument.dynamicExpiry) {
    target = parseFlattradeExpiry(instrument.dynamicExpiry);
    if (target) target.setHours(closeHour, 30, 0, 0);
  }

  // 2. Fallback to calendar calculation if running offline
  if (!target || Number.isNaN(target.getTime())) {
    target = new Date(ist);
    target.setHours(15, 30, 0, 0);

    if (instrument.expiryType === 'WEEKLY_THU' || instrument.expiryType === 'WEEKLY_TUE') {
      const targetDay = instrument.expiryType === 'WEEKLY_THU' ? 4 : 2;
      let diff = (targetDay - ist.getDay() + 7) % 7;
      if (diff === 0 && ist.getTime() > target.getTime()) diff = 7;
      target.setDate(ist.getDate() + diff);
    } else if (instrument.expiryType === 'MONTHLY_THU') {
      const findLastThu = (year, month) => {
        const d = new Date(year, month + 1, 0, 15, 30, 0, 0);
        while (d.getDay() !== 4) d.setDate(d.getDate() - 1);
        return d;
      };
      let candidate = findLastThu(ist.getFullYear(), ist.getMonth());
      if (candidate.getTime() <= ist.getTime()) {
        candidate = findLastThu(ist.getFullYear(), ist.getMonth() + 1);
      }
      target.setTime(candidate.getTime());
    } else {
      const dayOfMonth = instrument.expiryType === 'MONTHLY_19' ? 19 : 25;
      target.setDate(dayOfMonth);
      target.setHours(23, 30, 0, 0);
      if (target.getTime() <= ist.getTime()) {
        target.setMonth(target.getMonth() + 1);
      }
      if (target.getDay() === 0) target.setDate(target.getDate() - 2);
      if (target.getDay() === 6) target.setDate(target.getDate() - 1);
    }
  }

  const msLeft = Math.max(target.getTime() - ist.getTime(), 3600 * 1000);
  const dteDays = Math.max(0.15, msLeft / (24 * 3600 * 1000));
  const label = target.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
  return {
    expiryLabel: label,
    dteDays: Number(dteDays.toFixed(2)),
    yearsToExpiry: Math.max(dteDays / 365, 1 / (365 * 8)),
  };
}
