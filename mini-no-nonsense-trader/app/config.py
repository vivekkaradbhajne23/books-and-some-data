from pydantic_settings import BaseSettings, SettingsConfigDict
from dataclasses import dataclass, field
from typing import Optional

class Settings(BaseSettings):
    USER_ID: str
    PASSWORD: str
    TOTP_SECRET: str
    API_KEY: str
    API_SECRET: str
    TELEGRAM_BOT_TOKEN: str
    TELEGRAM_CHAT_ID: str
    AUTH_BASE_URL: str = "https://flattrade.in"
    PI_HOST: str = "https://flattrade.in"
    PI_WEBSOCKET: str = "wss://piconnect.flattrade.in/PiConnectWSTp/"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()

@dataclass
class ScalperConfig:
    lots: int = 1
    entry_offset: float = 0.05      # Buy at LTP - 0.05
    sl_points: float = 1.00         # Stop-loss 1.00 pt below entry
    target_points: float = 0.50     # Target 0.50 pt above reference price
    target_from_ltp: bool = True    # True: Target = Initial LTP + 0.50 | False: Fill + 0.50
    entry_timeout_sec: int = 15     # Cancel & re-quote entry if unfilled after X seconds
    tick_size: float = 0.05
    square_off_time: str = "15:15"  # Mandatory intraday safety cutoff (IST)

@dataclass
class BotState:
    jkey: Optional[str] = None
    running: bool = False
    state: str = "IDLE"             # IDLE, PLACING_ENTRY, WAITING_ENTRY, IN_POSITION
    active_symbol: Optional[str] = None
    active_token: Optional[str] = None
    exchange: str = "NFO"
    lot_size: int = 1
    current_ltp: float = 0.0
    entry_order_id: Optional[str] = None
    sl_order_id: Optional[str] = None
    entry_price: float = 0.0
    sl_price: float = 0.0
    target_price: float = 0.0
    trades_won: int = 0
    session_points: float = 0.0
    config: ScalperConfig = field(default_factory=ScalperConfig)

bot_state = BotState()
