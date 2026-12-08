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
from app.api.deps import require_roles, get_current_user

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
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List user profiles scoped to the current administrator (Admin only).
    """
    return list_users(db, current_user=current_user, skip=skip, limit=limit)

@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_new_user(
    user_in: UserCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a new user or sub-admin account under the current administrator (BRD Rule 12).
    """
    return create_user(db, user_in=user_in, created_by=current_user.id)

@router.patch("/{user_id}/status", response_model=UserResponse)
def change_user_status(
    user_id: str, 
    is_active: bool, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Activate or deactivate a scoped user account (Admin only - BRD Rule 12).
    """
    return update_user_status(db, user_id=user_id, is_active=is_active, current_user=current_user)
