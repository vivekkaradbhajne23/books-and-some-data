import json
import logging
import httpx
from app.config import settings, bot_state

logger = logging.getLogger(__name__)

def round_tick(price: float, tick: float = 0.05) -> float:
    return round(round(price / tick) * tick, 2)

async def _post_pi(endpoint: str, payload: dict) -> dict:
    body = f"jData={json.dumps(payload)}&jKey={bot_state.jkey}"
    async with httpx.AsyncClient(timeout=10.0) as client:
        res = await client.post(
            f"{settings.PI_HOST}/{endpoint}",
            content=body,
            headers={"Content-Type": "application/x-www-form-urlencoded"}
        )
        data = res.json()
        if isinstance(data, dict) and data.get("stat") == "Not_Ok":
            raise RuntimeError(f"Flattrade {endpoint} error: {data.get('emsg')}")
        return data

async def get_ltp(exchange: str, token: str) -> float:
    data = await _post_pi("GetQuotes", {
        "uid": settings.USER_ID,
        "exch": exchange,
        "token": token
    })
    return float(data["lp"])

async def place_order(
    exchange: str,
    tsym: str,
    qty: int,
    side: str,          # "B" or "S"
    order_type: str,    # "LMT", "MKT", "SL-LMT"
    price: float = 0.0,
    trigger_price: float = 0.0,
    remarks: str = "SCALPER"
) -> str:
    payload = {
        "uid": settings.USER_ID,
        "actid": settings.USER_ID,
        "exch": exchange,
        "tsym": tsym,
        "qty": str(qty),
        "prc": str(round_tick(price)),
        "trgprc": str(round_tick(trigger_price)) if trigger_price > 0 else "0",
        "dscqty": "0",
        "prd": "M",             # NRML / Margin for options
        "trantype": side,       # B = Buy, S = Sell
        "prctyp": order_type,   # LMT, MKT, SL-LMT
        "ret": "DAY",
        "remarks": remarks
    }
    res = await _post_pi("PlaceOrder", payload)
    return str(res["norenordno"])

async def cancel_order(order_id: str) -> bool:
    try:
        await _post_pi("CancelOrder", {
            "uid": settings.USER_ID,
            "norenordno": order_id
        })
        return True
    except Exception as e:
        logger.warning(f"CancelOrder {order_id} warning: {e}")
        return False

async def get_order_status(order_id: str) -> dict:
    orders = await _post_pi("OrderBook", {"uid": settings.USER_ID})
    if isinstance(orders, list):
        for o in orders:
            if str(o.get("norenordno")) == str(order_id):
                return o
    return {}
