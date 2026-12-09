from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token
from app.schemas.auth import LoginRequest, Token, UserResponse, RoleResponse, AdminRegisterRequest, UserCreate, ProfileUpdateRequest
from app.models.user import Role
from app.models.user import User
from app.services.user_service import (
    authenticate_user, 
    create_user,
    update_my_profile,
    seed_default_roles_and_users,
    SYSTEM_ROLES
)
from app.services.yard_service import seed_yard_slots_for_workspace
from app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication & Access"])

@router.post("/login", response_model=Token)
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate user with email and password, returning signed JWT and role permissions.
    """
    user = authenticate_user(db, email=login_data.email, password=login_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account has been deactivated. Please contact an administrator.",
        )

    roles = user.roles
    access_token = create_access_token(subject=user.id, roles=roles)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }

@router.post("/register-admin", response_model=Token, status_code=status.HTTP_201_CREATED)
def register_admin_profile(reg_data: AdminRegisterRequest, db: Session = Depends(get_db)):
    """
    Self-register a new independent Port Administrator profile.
    """
    if not db.query(Role).filter(Role.role_name == "ADMIN").first():
        seed_default_roles_and_users(db)

    new_admin = create_user(
        db,
        user_in=UserCreate(
            full_name=reg_data.full_name,
            email=reg_data.email,
            employee_id=reg_data.employee_id,
            password=reg_data.password,
            role_names=["ADMIN"],
            is_active=True,
        ),
        created_by=None,
    )
    seed_yard_slots_for_workspace(db, owner_id=new_admin.id)
    access_token = create_access_token(subject=new_admin.id, roles=new_admin.roles)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": new_admin,
    }


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    """
    Return currently authenticated user's profile and active roles.
    """
    return current_user


@router.patch("/me", response_model=UserResponse)
def update_current_user_profile(
    profile_in: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update authenticated user's profile name or password (BRD Section 5.1).
    """
    return update_my_profile(
        db,
        current_user=current_user,
        full_name=profile_in.full_name,
        current_password=profile_in.current_password,
        new_password=profile_in.new_password,
    )

@router.get("/roles", response_model=List[RoleResponse])
def get_system_roles(db: Session = Depends(get_db)):
    """
    List all predefined system roles.
    """
    roles = db.query(Role).all()
    if not roles:
        seed_default_roles_and_users(db)
        roles = db.query(Role).all()
    return roles

@router.post("/seed", status_code=status.HTTP_200_OK)
def trigger_seed(db: Session = Depends(get_db)):
    """
    Initialize/seed standard roles and demo users for testing.
    """
    seed_default_roles_and_users(db)
    return {"message": "Default roles and persona accounts seeded successfully."}
