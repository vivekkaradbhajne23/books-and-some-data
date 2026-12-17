import asyncio
import json
import logging
import websockets
from app.config import settings, bot_state

logger = logging.getLogger(__name__)

class FlattradeWS:
    def __init__(self, on_tick_callback, on_order_callback):
        self.ws = None
        self.on_tick = on_tick_callback
        self.on_order = on_order_callback
        self.subscribed_key: str | None = None

    async def subscribe(self, exchange: str, token: str):
        key = f"{exchange}|{token}"
        self.subscribed_key = key
        if self.ws:
            await self.ws.send(json.dumps({"t": "t", "k": key}))

    async def unsubscribe(self):
        if self.ws and self.subscribed_key:
            await self.ws.send(json.dumps({"t": "u", "k": self.subscribed_key}))
        self.subscribed_key = None

    async def run_forever(self):
        while True:
            try:
                if not bot_state.jkey:
                    await asyncio.sleep(2)
                    continue

                async with websockets.connect(settings.PI_WEBSOCKET, ping_interval=20) as ws:
                    self.ws = ws
                    # Authenticate WS session
                    await ws.send(json.dumps({
                        "t": "c",
                        "uid": settings.USER_ID,
                        "actid": settings.USER_ID,
                        "susertoken": bot_state.jkey,
                        "source": "API"
                    }))

                    # Re-subscribe if active symbol exists
                    if self.subscribed_key:
                        await ws.send(json.dumps({"t": "t", "k": self.subscribed_key}))

                    async for raw in ws:
                        msg = json.loads(raw)
                        msg_type = msg.get("t")

                        # Tick update ('tk' = initial snapshot, 'tf' = feed update)
                        if msg_type in ("tk", "tf") and "lp" in msg:
                            if msg.get("tk") == bot_state.active_token:
                                ltp = float(msg["lp"])
                                bot_state.current_ltp = ltp
                                await self.on_tick(ltp)

                        # Order update ('om')
                        elif msg_type == "om":
                            await self.on_order(msg)

            except Exception as e:
                logger.error(f"WebSocket disconnected: {e}. Reconnecting in 2s...")
                self.ws = None
                await asyncio.sleep(2)
