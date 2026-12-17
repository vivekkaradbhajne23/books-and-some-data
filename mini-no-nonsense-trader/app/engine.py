import asyncio
import logging
from datetime import datetime
from zoneinfo import ZoneInfo
from app.config import bot_state
from app.broker import get_ltp, place_order, cancel_order, get_order_status, round_tick

logger = logging.getLogger(__name__)
IST = ZoneInfo("Asia/Kolkata")

class ScalpEngine:
    def __init__(self, notify_fn, ws_client):
        self.notify = notify_fn
        self.ws = ws_client
        self._lock = asyncio.Lock()
        self._entry_placed_at: float = 0.0

    async def start_scalping(self, inst: dict):
        async with self._lock:
            bot_state.active_symbol = inst["tsym"]
            bot_state.active_token = inst["token"]
            bot_state.lot_size = inst["lotsize"]
            bot_state.config.tick_size = inst["ticksize"]
            bot_state.trades_won = 0
            bot_state.session_points = 0.0
            bot_state.running = True
            bot_state.state = "PLACING_ENTRY"

        await self.ws.subscribe(bot_state.exchange, bot_state.active_token)
        await self._execute_next_entry()

    async def stop_scalping(self, reason: str = "Stopped by user"):
        async with self._lock:
            was_active = bot_state.running
            bot_state.running = False
            bot_state.state = "IDLE"

            if bot_state.entry_order_id:
                await cancel_order(bot_state.entry_order_id)
                bot_state.entry_order_id = None

            if bot_state.sl_order_id:
                await cancel_order(bot_state.sl_order_id)
                bot_state.sl_order_id = None

        await self.ws.unsubscribe()
        if was_active:
            await self.notify(
                f"🛑 **SCALPER HALTED**\n"
                f"Reason: {reason}\n"
                f"Trades Won: `{bot_state.trades_won}` | Net Points: `{bot_state.session_points:+.2f}`\n"
                f"Waiting for next option input..."
            )

    async def _execute_next_entry(self):
        if not bot_state.running:
            return

        # Check intraday square-off cutoff
        now_ist = datetime.now(IST).strftime("%H:%M")
        if now_ist >= bot_state.config.square_off_time:
            await self.stop_scalping(f"Reached intraday cutoff ({bot_state.config.square_off_time} IST)")
            return

        cfg = bot_state.config
        ltp = await get_ltp(bot_state.exchange, bot_state.active_token)
        bot_state.current_ltp = ltp

        buy_price = round_tick(ltp - cfg.entry_offset, cfg.tick_size)
        sl_price = round_tick(buy_price - cfg.sl_points, cfg.tick_size)
        ref_price = ltp if cfg.target_from_ltp else buy_price
        target_price = round_tick(ref_price + cfg.target_points, cfg.tick_size)

        qty = cfg.lots * bot_state.lot_size

        await self.notify(
            f"📊 **{bot_state.active_symbol}** --> `{ltp:.2f}`\n"
            f"Placing Buy: `{buy_price:.2f}` | Qty: `{qty}` ({cfg.lots} lot)\n"
            f"SL: `{sl_price:.2f}` (-{cfg.sl_points:.2f}) | Target: `{target_price:.2f}` (+{cfg.target_points:.2f})"
        )

        order_id = await place_order(
            exchange=bot_state.exchange,
            tsym=bot_state.active_symbol,
            qty=qty,
            side="B",
            order_type="LMT",
            price=buy_price,
            remarks="SCALP_ENTRY"
        )

        bot_state.entry_order_id = order_id
        bot_state.sl_price = sl_price
        bot_state.target_price = target_price
        bot_state.state = "WAITING_ENTRY"
        self._entry_placed_at = asyncio.get_event_loop().time()

    async def on_order_update(self, msg: dict):
        """Triggered immediately by Flattrade WebSocket order stream."""
        if not bot_state.running:
            return

        ord_id = str(msg.get("norenordno", ""))
        status = msg.get("status", "").upper()

        # 1. Entry Limit Order Filled
        if bot_state.state == "WAITING_ENTRY" and ord_id == bot_state.entry_order_id:
            if status == "COMPLETE":
                async with self._lock:
                    fill_price = float(msg.get("flprc") or msg.get("prc") or bot_state.current_ltp)
                    bot_state.entry_price = fill_price
                    bot_state.entry_order_id = None

                    # Recalculate exact SL from actual fill price
                    cfg = bot_state.config
                    bot_state.sl_price = round_tick(fill_price - cfg.sl_points, cfg.tick_size)
                    if not cfg.target_from_ltp:
                        bot_state.target_price = round_tick(fill_price + cfg.target_points, cfg.tick_size)

                    # Place exchange-side Stop-Loss immediately
                    sl_trigger = bot_state.sl_price
                    sl_limit = round_tick(sl_trigger - (cfg.tick_size * 2), cfg.tick_size)
                    qty = cfg.lots * bot_state.lot_size

                    sl_ord_id = await place_order(
                        exchange=bot_state.exchange,
                        tsym=bot_state.active_symbol,
                        qty=qty,
                        side="S",
                        order_type="SL-LMT",
                        price=sl_limit,
                        trigger_price=sl_trigger,
                        remarks="SCALP_SL"
                    )
                    bot_state.sl_order_id = sl_ord_id
                    bot_state.state = "IN_POSITION"

                await self.notify(
                    f"✅ **BOUGHT** `{bot_state.active_symbol}` @ `{fill_price:.2f}`\n"
                    f"🛡 Exchange SL Active @ `{bot_state.sl_price:.2f}`\n"
                    f"🎯 Target Watching @ `{bot_state.target_price:.2f}`"
                )

            elif status in ("REJECTED", "CANCELLED"):
                await self.stop_scalping(f"Entry order {status}: {msg.get('rejreason', '')}")

        # 2. Stop-Loss Order Filled -> HALT IMMEDIATELY
        elif bot_state.state == "IN_POSITION" and ord_id == bot_state.sl_order_id:
            if status == "COMPLETE":
                exit_price = float(msg.get("flprc") or bot_state.sl_price)
                loss_pts = round(exit_price - bot_state.entry_price, 2)
                bot_state.session_points = round(bot_state.session_points + loss_pts, 2)
                bot_state.sl_order_id = None

                await self.notify(
                    f"💥 **STOP-LOSS HIT** `{bot_state.active_symbol}`\n"
                    f"Entry: `{bot_state.entry_price:.2f}` -> Exit: `{exit_price:.2f}` (`{loss_pts:+.2f}` pts)\n"
                    f"Halting loop as configured."
                )
                await self.stop_scalping("Stop-Loss hit (Loss-making trade)")

    async def on_tick(self, ltp: float):
        """Triggered on every live tick from Flattrade WebSocket."""
        if not bot_state.running:
            return

        # Re-quote entry if unfilled past entry_timeout_sec
        if bot_state.state == "WAITING_ENTRY" and bot_state.entry_order_id:
            elapsed = asyncio.get_event_loop().time() - self._entry_placed_at
            if elapsed >= bot_state.config.entry_timeout_sec:
                async with self._lock:
                    if bot_state.state == "WAITING_ENTRY" and bot_state.entry_order_id:
                        await cancel_order(bot_state.entry_order_id)
                        bot_state.entry_order_id = None
                        bot_state.state = "PLACING_ENTRY"
                await self._execute_next_entry()
                return

        # Check Target Hit while in position
        if bot_state.state == "IN_POSITION" and ltp >= bot_state.target_price:
            async with self._lock:
                if bot_state.state != "IN_POSITION":
                    return
                bot_state.state = "EXITING_TARGET"

                # 1. Cancel Exchange SL first so we don't double-sell
                if bot_state.sl_order_id:
                    await cancel_order(bot_state.sl_order_id)
                    bot_state.sl_order_id = None

                # 2. Exit immediately at Market
                qty = bot_state.config.lots * bot_state.lot_size
                exit_ord_id = await place_order(
                    exchange=bot_state.exchange,
                    tsym=bot_state.active_symbol,
                    qty=qty,
                    side="S",
                    order_type="MKT",
                    remarks="SCALP_TARGET"
                )

            # Fetch fill price and loop
            await asyncio.sleep(0.4)
            ord_info = await get_order_status(exit_ord_id)
            exit_price = float(ord_info.get("avgprc") or ltp)
            pnl_pts = round(exit_price - bot_state.entry_price, 2)

            bot_state.trades_won += 1
            bot_state.session_points = round(bot_state.session_points + pnl_pts, 2)

            await self.notify(
                f"💰 **TARGET BOOKED (+{pnl_pts:.2f} pts)**\n"
                f"Entry: `{bot_state.entry_price:.2f}` -> Exit: `{exit_price:.2f}`\n"
                f"Streak: `{bot_state.trades_won}` wins | Total: `{bot_state.session_points:+.2f}` pts\n"
                f"🔄 Repeating next entry..."
            )

            # Immediately start next scalp cycle
            bot_state.state = "PLACING_ENTRY"
            await self._execute_next_entry()
