import asyncio
import logging
from telegram import Update
from telegram.ext import Application, CommandHandler, MessageHandler, ContextTypes, filters
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from zoneinfo import ZoneInfo

from app.config import settings, bot_state
from app.auth import login_flattrade
from app.scrip_master import scrip_master
from app.ws_feed import FlattradeWS
from app.engine import ScalpEngine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)
IST = ZoneInfo("Asia/Kolkata")

tg_app: Application | None = None
engine: ScalpEngine | None = None

async def send_tg(text: str):
    if tg_app:
        await tg_app.bot.send_message(
            chat_id=settings.TELEGRAM_CHAT_ID,
            text=text,
            parse_mode="Markdown"
        )

def is_authorized(update: Update) -> bool:
    return str(update.effective_chat.id) == str(settings.TELEGRAM_CHAT_ID)

async def cmd_help(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not is_authorized(update):
        return
    cfg = bot_state.config
    msg = (
        "🤖 **Flattrade Micro-Scalper Controls**\n\n"
        "**Start Scalping (send plain text):**\n"
        "`nifty 29dec 26400 ce`\n\n"
        "**Dynamic Configuration Commands:**\n"
        f"• `/lots <int>` — Lots per trade (Current: `{cfg.lots}`)\n"
        f"• `/offset <float>` — Buy offset below LTP (Current: `{cfg.entry_offset}`)\n"
        f"• `/sl <float>` — Stop-loss points (Current: `{cfg.sl_points}`)\n"
        f"• `/target <float>` — Target profit points (Current: `{cfg.target_points}`)\n"
        f"• `/ref <ltp|fill>` — Target base price (Current: `{'ltp' if cfg.target_from_ltp else 'fill'}`)\n"
        f"• `/timeout <sec>` — Re-quote unfilled buy after X sec (Current: `{cfg.entry_timeout_sec}s`)\n"
        f"• `/cutoff <HH:MM>` — Auto square-off time IST (Current: `{cfg.square_off_time}`)\n\n"
        "**Control Commands:**\n"
        "• `/status` — Show live state & active parameters\n"
        "• `/stop` — Cancel pending orders & stop loop\n"
        "• `/login` — Re-authenticate Flattrade & sync Scrip Master"
    )
    await update.message.reply_text(msg, parse_mode="Markdown")

async def cmd_status(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not is_authorized(update):
        return
    cfg = bot_state.config
    await update.message.reply_text(
        f"📡 **Bot Status:** `{bot_state.state}`\n"
        f"Symbol: `{bot_state.active_symbol or 'None'}` (Lot: `{bot_state.lot_size}`)\n"
        f"LTP: `{bot_state.current_ltp:.2f}` | Entry: `{bot_state.entry_price:.2f}`\n"
        f"SL: `{bot_state.sl_price:.2f}` | Target: `{bot_state.target_price:.2f}`\n"
        f"Wins: `{bot_state.trades_won}` | Net Pts: `{bot_state.session_points:+.2f}`\n\n"
        f"⚙️ **Config:** Lots=`{cfg.lots}`, Offset=`{cfg.entry_offset}`, SL=`{cfg.sl_points}`, "
        f"Target=`{cfg.target_points}`, Ref=`{'LTP' if cfg.target_from_ltp else 'FILL'}`, Timeout=`{cfg.entry_timeout_sec}s`",
        parse_mode="Markdown"
    )

async def cmd_stop(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not is_authorized(update):
        return
    await engine.stop_scalping("Manual `/stop` command")

async def cmd_set_param(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not is_authorized(update):
        return
    cmd = update.message.text.split()[0].lstrip("/").lower()
    if not context.args:
        await update.message.reply_text(f"Usage: `/{cmd} <value>`", parse_mode="Markdown")
        return

    val = context.args[0].strip()
    cfg = bot_state.config
    try:
        if cmd == "lots":
            cfg.lots = max(1, int(val))
        elif cmd == "offset":
            cfg.entry_offset = max(0.0, float(val))
        elif cmd == "sl":
            cfg.sl_points = max(0.05, float(val))
        elif cmd == "target":
            cfg.target_points = max(0.05, float(val))
        elif cmd == "ref":
            cfg.target_from_ltp = (val.lower() == "ltp")
        elif cmd == "timeout":
            cfg.entry_timeout_sec = max(3, int(val))
        elif cmd == "cutoff":
            cfg.square_off_time = val
        await update.message.reply_text(f"✅ Updated `{cmd}` -> `{val}`", parse_mode="Markdown")
    except Exception as e:
        await update.message.reply_text(f"❌ Invalid value: {e}")

async def cmd_login(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not is_authorized(update):
        return
    await update.message.reply_text("🔄 Authenticating Flattrade & syncing Scrip Master...")
    await bootstrap_session()
    await update.message.reply_text("✅ Ready! Send an option name (e.g., `nifty 29dec 26400 ce`).", parse_mode="Markdown")

async def handle_option_input(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not is_authorized(update):
        return
    text = update.message.text.strip()
    if bot_state.running:
        await update.message.reply_text("⚠️ Scalper is currently running. Send `/stop` first before switching contracts.", parse_mode="Markdown")
        return

    try:
        inst = scrip_master.resolve_human_query(text)
        await engine.start_scalping(inst)
    except Exception as e:
        await update.message.reply_text(f"❌ {e}")

async def bootstrap_session():
    await login_flattrade()
    await scrip_master.sync()

async def main():
    global tg_app, engine

    tg_app = Application.builder().token(settings.TELEGRAM_BOT_TOKEN).build()
    ws_client = FlattradeWS(
        on_tick_callback=lambda ltp: engine.on_tick(ltp),
        on_order_callback=lambda msg: engine.on_order_update(msg)
    )
    engine = ScalpEngine(notify_fn=send_tg, ws_client=ws_client)

    # Register Telegram Handlers
    tg_app.add_handler(CommandHandler(["start", "help"], cmd_help))
    tg_app.add_handler(CommandHandler("status", cmd_status))
    tg_app.add_handler(CommandHandler("stop", cmd_stop))
    tg_app.add_handler(CommandHandler("login", cmd_login))
    for param in ["lots", "offset", "sl", "target", "ref", "timeout", "cutoff"]:
        tg_app.add_handler(CommandHandler(param, cmd_set_param))
    tg_app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_option_input))

    # Morning Auto-Login & Scrip Sync at 08:45 AM IST
    scheduler = AsyncIOScheduler(timezone=IST)
    scheduler.add_job(bootstrap_session, "cron", day_of_week="mon-fri", hour=8, minute=45)
    scheduler.start()

    await bootstrap_session()
    asyncio.create_task(ws_client.run_forever())

    await tg_app.initialize()
    await tg_app.start()
    await tg_app.updater.start_polling()
    await send_tg("🟢 **Flattrade Scalper Online.** Send `/help` or type an option (e.g., `nifty 29dec 26400 ce`).")

    # Keep running forever
    await asyncio.Event().wait()

if __name__ == "__main__":
    asyncio.run(main())
