import hashlib
import logging
from urllib.parse import urlparse, parse_qs
import httpx
import pyotp
from app.config import settings, bot_state

logger = logging.getLogger(__name__)

async def login_flattrade() -> str:
    """Performs automated TOTP + SHA256 OAuth flow to obtain daily jKey."""
    async with httpx.AsyncClient(timeout=15.0) as client:
        # 1. Get session SID
        res_sid = await client.post(
            f"{settings.AUTH_BASE_URL}/auth/session",
            headers={"Accept": "application/json"}
        )
        sid = res_sid.text.strip().strip('"')

        # 2. Generate TOTP & Password SHA-256
        totp = pyotp.TOTP(settings.TOTP_SECRET).now()
        pwd_hash = hashlib.sha256(settings.PASSWORD.encode()).hexdigest()

        login_payload = {
            "UserName": settings.USER_ID,
            "Password": pwd_hash,
            "PAN_DOB": totp,
            "App": "",
            "ClientID": "",
            "Key": "",
            "APIKey": settings.API_KEY,
            "Sid": sid,
            "Override": "Y"
        }
        res_auth = await client.post(
            f"{settings.AUTH_BASE_URL}/ftauth",
            json=login_payload
        )
        auth_data = res_auth.json()
        redirect_url = auth_data.get("RedirectURL", "")
        if not redirect_url:
            raise RuntimeError(f"Flattrade Auth Failed: {auth_data}")

        parsed = urlparse(redirect_url)
        request_code = parse_qs(parsed.query).get("code", [None])[0]
        if not request_code:
            raise RuntimeError("Missing request_code in RedirectURL")

        # 3. Exchange request_code for jKey token
        api_secret_hash = hashlib.sha256(
            f"{settings.API_KEY}{request_code}{settings.API_SECRET}".encode()
        ).hexdigest()

        token_res = await client.post(
            f"{settings.AUTH_BASE_URL}/trade/apitoken",
            json={
                "api_key": settings.API_KEY,
                "request_code": request_code,
                "api_secret": api_secret_hash
            }
        )
        token_data = token_res.json()
        jkey = token_data.get("token")
        if not jkey:
            raise RuntimeError(f"Failed to retrieve jKey: {token_data}")

        bot_state.jkey = jkey
        logger.info("Flattrade login successful.")
        return jkey
