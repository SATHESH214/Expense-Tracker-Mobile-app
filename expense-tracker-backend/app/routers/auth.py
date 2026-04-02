from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from datetime import datetime, timezone

from app.database.session import get_database
from app.schemas.user import UserCreate, UserLogin
from app.schemas.auth import Token
from app.core.security import hash_password, verify_password, create_access_token
from app.core.dependencies import get_current_user
from app.schemas.password_reset import ForgotPasswordRequest, ResetPasswordConfirm
from app.services.password_reset_service import (
    create_password_reset_request,
    confirm_password_reset,
)
from app.services.activity_log_service import log_activity


router = APIRouter(prefix="/auth", tags=["Auth"])


def normalize_email(email: str) -> str:
    return email.strip().lower()


def serialize_user(user: dict) -> dict:
    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"],
        "role": user.get("role", "user"),
        "is_active": user.get("is_active", True),
        "profile_photo_url": user.get("profile_photo_url"),
        "created_at": user.get("created_at"),
    }


def build_invalid_credentials_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password",
    )


async def authenticate_user_by_email(db, email: str, password: str) -> dict:
    normalized_email = normalize_email(email)
    db_user = await db.users.find_one({"email": normalized_email})

    if not db_user:
        raise build_invalid_credentials_error()

    if not verify_password(password, db_user["password_hash"]):
        raise build_invalid_credentials_error()

    if not db_user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    return db_user


def build_access_token_for_user(db_user: dict) -> str:
    return create_access_token(
        data={
            "sub": db_user["email"],
            "user_id": str(db_user["_id"]),
            "role": db_user.get("role", "user"),
        }
    )


@router.post("/signup")
async def signup(user: UserCreate, db=Depends(get_database)):
    try:
        normalized_email = normalize_email(user.email)

        existing_user = await db.users.find_one({"email": normalized_email})
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )

        now = datetime.now(timezone.utc)

        new_user = {
            "name": user.name.strip(),
            "email": normalized_email,
            "password_hash": hash_password(user.password),
            "role": "user",
            "is_active": True,
            "created_at": now,
        }

        result = await db.users.insert_one(new_user)
        created_user = await db.users.find_one({"_id": result.inserted_id})

        try:
            await log_activity(
                db=db,
                user_id=str(result.inserted_id),
                action="USER_SIGNUP",
                module="AUTH",
                details=f"New user signed up with email: {normalized_email}",
            )
        except Exception as log_error:
            print("Signup log activity error:", repr(log_error))

        return {
            "message": "User created successfully",
            "user": serialize_user(created_user),
        }

    except HTTPException:
        raise
    except Exception as e:
        print("Signup error:", repr(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Signup failed. Please try again later.",
        )


@router.post("/login", response_model=Token)
async def login(user: UserLogin, db=Depends(get_database)):
    try:
        db_user = await authenticate_user_by_email(db, user.email, user.password)
        access_token = build_access_token_for_user(db_user)

        await log_activity(
            db=db,
            user_id=str(db_user["_id"]),
            action="USER_LOGIN",
            module="AUTH",
            details=f"User logged in: {db_user['email']}",
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
        }

    except HTTPException:
        raise
    except Exception as e:
        print("Login error:", repr(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to login right now. Please try again.",
        )


@router.post("/token", response_model=Token)
async def login_for_swagger(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db=Depends(get_database),
):
    try:
        db_user = await authenticate_user_by_email(
            db,
            form_data.username,
            form_data.password,
        )
        access_token = build_access_token_for_user(db_user)

        await log_activity(
            db=db,
            user_id=str(db_user["_id"]),
            action="USER_LOGIN_SWAGGER",
            module="AUTH",
            details=f"User logged in via Swagger: {db_user['email']}",
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
        }

    except HTTPException:
        raise
    except Exception as e:
        print("Swagger login error:", repr(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to login right now. Please try again.",
        )


@router.post("/forgot-password/request")
async def forgot_password_request(
    payload: ForgotPasswordRequest,
    db=Depends(get_database),
):
    normalized_email = normalize_email(payload.email)
    user = await db.users.find_one({"email": normalized_email})

    if user and user.get("is_active", True):
        try:
            await create_password_reset_request(db, user)

            await log_activity(
                db=db,
                user_id=str(user["_id"]),
                action="FORGOT_PASSWORD_REQUEST",
                module="AUTH",
                details=f"Password reset requested for email: {user['email']}",
            )
        except Exception as e:
            print("Forgot password email send failed:", repr(e))

    return {
        "message": "If that email exists, a password reset link has been sent."
    }


@router.post("/forgot-password/confirm")
async def forgot_password_confirm(
    payload: ResetPasswordConfirm,
    db=Depends(get_database),
):
    try:
        success, message = await confirm_password_reset(
            db=db,
            token=payload.token,
            new_password=payload.new_password,
        )

        if not success:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=message,
            )

        await log_activity(
            db=db,
            user_id=None,
            action="FORGOT_PASSWORD_CONFIRM",
            module="AUTH",
            details="Password reset confirmed successfully",
        )

        return {"message": message}

    except HTTPException:
        raise
    except Exception as e:
        print("Forgot password confirm error:", repr(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Password reset failed. Please try again.",
        )


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return serialize_user(current_user)