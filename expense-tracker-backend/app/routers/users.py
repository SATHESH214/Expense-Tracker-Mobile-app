import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from datetime import datetime, timezone

from app.database.session import get_database
from app.core.dependencies import get_current_user
from app.schemas.user import UserResponse, UserUpdate
from app.core.config import settings

router = APIRouter(prefix="/users", tags=["Users"])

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

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return serialize_user(current_user)

@router.put("/me", response_model=UserResponse)
async def update_profile(
    update_data: UserUpdate,
    current_user: dict = Depends(get_current_user),
    db = Depends(get_database)
):
    update_dict = update_data.model_dump(exclude_unset=True)
    if not update_dict:
        return serialize_user(current_user)

    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": update_dict}
    )
    
    updated_user = await db.users.find_one({"_id": current_user["_id"]})
    return serialize_user(updated_user)

@router.post("/me/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
    db = Depends(get_database)
):
    # Create avatar directory
    avatar_dir = os.path.join(settings.UPLOAD_DIR, "avatars")
    os.makedirs(avatar_dir, exist_ok=True)
    
    # Generate unique filename
    file_ext = os.path.splitext(file.filename)[1]
    filename = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(avatar_dir, filename)
    
    # Save file
    try:
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not save file: {str(e)}"
        )
        
    # Update user in DB
    avatar_url = f"/uploads/avatars/{filename}"
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"profile_photo_url": avatar_url}}
    )
    
    return {"avatar_url": avatar_url}
