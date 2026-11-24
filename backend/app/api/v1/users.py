from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.auth import UserCreate, UserResponse, UserUpdate
from app.models.user import User
from app.services.user_service import (
    create_user, 
    list_users, 
    get_user_by_id, 
    update_user_status
)
from app.api.deps import require_roles

# Business Rule 12: Only administrators can create or deactivate users.
router = APIRouter(
    prefix="/users", 
    tags=["User Management (Admin Only)"],
    dependencies=[Depends(require_roles(["ADMIN"]))]
)

@router.get("", response_model=List[UserResponse])
def get_all_users(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(get_db)
):
    """
    List all registered users with their roles (Admin only).
    """
    return list_users(db, skip=skip, limit=limit)

@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_new_user(
    user_in: UserCreate, 
    db: Session = Depends(get_db)
):
    """
    Create a new user account with role assignment (Admin only - BRD Rule 12).
    """
    return create_user(db, user_in=user_in)

@router.patch("/{user_id}/status", response_model=UserResponse)
def change_user_status(
    user_id: str, 
    is_active: bool, 
    db: Session = Depends(get_db)
):
    """
    Activate or deactivate a user account (Admin only - BRD Rule 12).
    """
    return update_user_status(db, user_id=user_id, is_active=is_active)
