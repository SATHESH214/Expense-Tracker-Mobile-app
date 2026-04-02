import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pymongo.errors import OperationFailure

from app.core.config import settings
from app.database.session import close_mongo_connection, get_database
from app.routers import (
    admin,
    analytics,
    auth,
    budgets,
    categories,
    expenses,
    recurring_expenses,
    reports,
    reviews,
    users,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

logger = logging.getLogger("expense_tracker_api")


async def ensure_category_unique_index(db):
    try:
        await db.categories.create_index("category_name", unique=True)
    except OperationFailure as exc:
        if getattr(exc, "code", None) == 86 or "IndexKeySpecsConflict" in str(exc):
            try:
                await db.categories.drop_index("category_name_1")
            except Exception:
                pass
            await db.categories.create_index("category_name", unique=True)
        else:
            raise


async def ensure_password_reset_token_unique_index(db):
    try:
        await db.password_reset_tokens.create_index("token_hash", unique=True)
    except OperationFailure as exc:
        if getattr(exc, "code", None) == 86 or "IndexKeySpecsConflict" in str(exc):
            try:
                await db.password_reset_tokens.drop_index("token_hash_1")
            except Exception:
                pass
            await db.password_reset_tokens.create_index("token_hash", unique=True)
        else:
            raise


async def create_indexes():
    db = get_database()

    logger.info("Creating database indexes...")

    await db.users.create_index("email", unique=True)
    await db.users.create_index("role")
    await db.users.create_index("is_active")
    await db.users.create_index("created_at")

    await ensure_category_unique_index(db)

    await db.budgets.create_index(
        [("user_id", 1), ("month", 1), ("year", 1)],
        unique=True,
    )

    await db.expenses.create_index("user_id")
    await db.expenses.create_index("category_id")
    await db.expenses.create_index("expense_date")
    await db.expenses.create_index("created_at")
    await db.expenses.create_index("payment_type")
    await db.expenses.create_index("payment_bank")
    await db.expenses.create_index("payment_by")
    await db.expenses.create_index("is_recurring")

    await db.recurring_expenses.create_index("user_id")
    await db.recurring_expenses.create_index("category_id")
    await db.recurring_expenses.create_index("next_due_date")
    await db.recurring_expenses.create_index("is_active")
    await db.recurring_expenses.create_index("last_processed_date")

    await ensure_password_reset_token_unique_index(db)
    await db.password_reset_tokens.create_index("user_id")
    await db.password_reset_tokens.create_index(
        "expires_at",
        expireAfterSeconds=0,
    )

    await db.reviews.create_index("user_id")
    await db.reviews.create_index("created_at")
    await db.reviews.create_index("rating")

    await db.activity_logs.create_index("user_id")
    await db.activity_logs.create_index("created_at")
    await db.activity_logs.create_index("action")
    await db.activity_logs.create_index("module")

    logger.info("Database indexes ensured successfully.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        logger.info("Upload directory ensured at: %s", settings.UPLOAD_DIR)

        await create_indexes()
        logger.info(
            "Application startup completed. Environment=%s Debug=%s",
            settings.APP_ENV,
            settings.DEBUG,
        )
        yield
    except Exception as exc:
        logger.exception("Application startup failed: %s", exc)
        raise
    finally:
        await close_mongo_connection()
        logger.info("MongoDB connection closed.")


app = FastAPI(
    title="Expense Tracker API",
    version="1.0.0",
    debug=settings.DEBUG,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/")
async def root():
    return {
        "message": "Expense Tracker API is running",
        "environment": settings.APP_ENV,
        "debug": settings.DEBUG,
    }


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "expense-tracker-api",
        "environment": settings.APP_ENV,
    }


@app.get("/health/db")
async def health_db():
    try:
        db = get_database()
        await db.command("ping")
        return {
            "status": "ok",
            "database": "connected",
        }
    except Exception as exc:
        logger.exception("Database health check failed: %s", exc)
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "database": "disconnected",
            },
        )


app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(budgets.router)
app.include_router(expenses.router)
app.include_router(recurring_expenses.router)
app.include_router(reviews.router)
app.include_router(admin.router)
app.include_router(analytics.router)
app.include_router(reports.router)
app.include_router(users.router)