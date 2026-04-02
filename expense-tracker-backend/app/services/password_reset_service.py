import secrets
import hashlib
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.security import hash_password
from app.services.email_service import send_password_reset_email


def generate_reset_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def build_reset_link(raw_token: str) -> str:
    base_url = settings.APP_BASE_URL or settings.FRONTEND_URL
    return f"{base_url}/reset-password?token={raw_token}"


async def create_password_reset_request(db, user: dict):
    raw_token = generate_reset_token()
    token_hash = hash_token(raw_token)

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.RESET_TOKEN_EXPIRE_MINUTES)
    user_id = user["_id"]

    await db.password_reset_tokens.update_many(
        {
            "user_id": user_id,
            "used_at": None,
        },
        {
            "$set": {
                "used_at": now,
            }
        }
    )

    reset_token_doc = {
        "user_id": user_id,
        "token_hash": token_hash,
        "expires_at": expires_at,
        "used_at": None,
        "created_at": now,
    }

    await db.password_reset_tokens.insert_one(reset_token_doc)

    reset_link = build_reset_link(raw_token)
    send_password_reset_email(user["email"], reset_link)


async def confirm_password_reset(db, token: str, new_password: str):
    token_hash = hash_token(token)

    reset_record = await db.password_reset_tokens.find_one({
        "token_hash": token_hash,
        "used_at": None,
    })

    if not reset_record:
        return False, "Invalid or already used reset token"

    now = datetime.now(timezone.utc)

    expires_at = reset_record["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at < now:
        return False, "Reset token has expired"

    user = await db.users.find_one({"_id": reset_record["user_id"]})

    if not user:
        return False, "User not found"

    try:
        new_password_hash = hash_password(new_password)
    except ValueError as e:
        return False, str(e)

    await db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": new_password_hash,
                "updated_at": now,
            }
        }
    )

    await db.password_reset_tokens.update_one(
        {"_id": reset_record["_id"]},
        {
            "$set": {
                "used_at": now,
            }
        }
    )

    await db.password_reset_tokens.update_many(
        {
            "user_id": user["_id"],
            "used_at": None,
        },
        {
            "$set": {
                "used_at": now,
            }
        }
    )

    return True, "Password reset successful"