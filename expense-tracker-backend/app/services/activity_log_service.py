from datetime import datetime, timezone
from bson import ObjectId


async def log_activity(
    db,
    *,
    user_id: str | None,
    action: str,
    module: str,
    details: str | None = None
):
    try:
        log_doc = {
            "user_id": ObjectId(user_id) if user_id and ObjectId.is_valid(user_id) else None,
            "action": action,
            "module": module,
            "details": details,
            "created_at": datetime.now(timezone.utc),
        }

        await db.activity_logs.insert_one(log_doc)

    except Exception as e:
        print("Activity log error:", str(e))