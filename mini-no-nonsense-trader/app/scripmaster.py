import csv
import io
import re
import logging
from datetime import datetime
import httpx

logger = logging.getLogger(__name__)

NFO_MASTER_URL = "https://amazonaws.com"
NFO_STOCK_URL = "https://amazonaws.com"

class ScripMaster:
    def __init__(self):
        self.instruments: list[dict] = []

    async def sync(self):
        """Downloads and caches NFO index & stock option instruments."""
        loaded = []
        async with httpx.AsyncClient(timeout=30.0) as client:
            for url in (NFO_MASTER_URL, NFO_STOCK_URL):
                try:
                    resp = await client.get(url)
                    if resp.status_code == 200:
                        reader = csv.DictReader(io.StringIO(resp.text))
                        for row in reader:
                            loaded.append({
                                "token": row.get("Token", "").strip(),
                                "tsym": row.get("Tradingsymbol", "").strip(),
                                "symbol": row.get("Symbol", "").strip().upper(),
                                "expiry": row.get("Expiry", "").strip().upper(),
                                "strike": float(row.get("Strike", 0) or 0),
                                "opttype": row.get("Optiontype", "").strip().upper(),
                                "lotsize": int(float(row.get("Lotsize", 1) or 1)),
                                "ticksize": float(row.get("Ticksize", 0.05) or 0.05),
                            })
                except Exception as e:
                    logger.warning(f"Failed loading scrip master {url}: {e}")
        self.instruments = loaded
        logger.info(f"Loaded {len(self.instruments)} NFO instruments.")

    def resolve_human_query(self, query: str) -> dict:
        """
        Parses natural input like:
        'nifty 29dec 26400 ce' or 'banknifty 30dec 52000 pe'
        and returns matching instrument metadata.
        """
        tokens = query.strip().upper().split()
        if len(tokens) < 4:
            raise ValueError("Format must be: `<SYMBOL> <DDMMM> <STRIKE> <CE|PE>` (e.g., `nifty 29dec 26400 ce`)")

        underlying = tokens[0]
        date_part = tokens[1]          # e.g., 29DEC or 29DEC2026
        strike = float(tokens[2])
        opt_type = tokens[3]

        if opt_type not in ("CE", "PE"):
            raise ValueError("Option type must be CE or PE.")

        # Match day & month prefix (e.g., '29DEC' matches '29-DEC-2026')
        m = re.match(r"^(\d{1,2})([A-Z]{3})", date_part)
        if not m:
            raise ValueError(f"Invalid date format '{date_part}'. Use DDMMM like 29DEC.")
        day_str = m.group(1).zfill(2)
        mon_str = m.group(2)

        matches = []
        for inst in self.instruments:
            if (
                inst["symbol"] == underlying
                and inst["opttype"] == opt_type
                and abs(inst["strike"] - strike) < 0.01
                and inst["expiry"].startswith(f"{day_str}-{mon_str}")
            ):
                matches.append(inst)

        if not matches:
            raise LookupError(f"No contract found for {underlying} {day_str}{mon_str} {strike:g} {opt_type}")

        # Pick nearest expiry if multiple years exist
        matches.sort(key=lambda x: datetime.strptime(x["expiry"], "%d-%b-%Y"))
        return matches[0]

scrip_master = ScripMaster()
