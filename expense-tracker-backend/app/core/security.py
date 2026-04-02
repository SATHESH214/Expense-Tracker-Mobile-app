from datetime import datetime, timedelta, timezone
import re

from jose import jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def validate_password_strength(password: str) -> None:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long")

    if len(password.encode("utf-8")) > 72:
        raise ValueError("Password must not be longer than 72 bytes")

    if not re.search(r"[A-Z]", password):
        raise ValueError("Password must include at least one uppercase letter")

    if not re.search(r"[a-z]", password):
        raise ValueError("Password must include at least one lowercase letter")

    if not re.search(r"\d", password):
        raise ValueError("Password must include at least one number")

    if not re.search(r"[^\w\s]", password):
        raise ValueError("Password must include at least one special character")


def hash_password(password: str) -> str:
    validate_password_strength(password)
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if len(plain_password.encode("utf-8")) > 72:
        return False
    return pwd_context.verify(plain_password, hashed_password)


def _build_token(data: dict, expires_delta: timedelta, token_type: str) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta

    to_encode.update({
        "exp": expire,
        "type": token_type,
        "iat": datetime.now(timezone.utc),
    })

    encoded_jwt = jwt.encode(
        to_encode,
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    return encoded_jwt


def create_access_token(data: dict) -> str:
    return _build_token(
        data=data,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        token_type="access",
    )


def create_refresh_token(data: dict) -> str:
    refresh_expire_days = getattr(settings, "REFRESH_TOKEN_EXPIRE_DAYS", 7)
    return _build_token(
        data=data,
        expires_delta=timedelta(days=refresh_expire_days),
        token_type="refresh",
    )