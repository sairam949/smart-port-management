from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status

from app.models.user import User, Role, UserRole
from app.schemas.auth import UserCreate, UserUpdate
from app.core.security import get_password_hash, verify_password

# 5 Core Roles defined in BRD
SYSTEM_ROLES = [
    {"role_name": "ADMIN", "description": "Port Administrator - Full system & user administration"},
    {"role_name": "OPERATIONS_OFFICER", "description": "Operations Officer - Vessel & Container management"},
    {"role_name": "YARD_OPERATOR", "description": "Yard Operator - Yard slot allocation & container relocation"},
    {"role_name": "GATE_OPERATOR", "description": "Gate Operator - Truck Gate-In & Gate-Out processing"},
    {"role_name": "OPERATIONS_MANAGER", "description": "Operations Manager - Command dashboards & reports"},
]

def get_user_by_email(db: Session, email: str) -> Optional[User]:
    return (
        db.query(User)
        .options(joinedload(User.user_roles).joinedload(UserRole.role))
        .filter(User.email == email.lower())
        .first()
    )

def get_user_by_id(db: Session, user_id: str) -> Optional[User]:
    return (
        db.query(User)
        .options(joinedload(User.user_roles).joinedload(UserRole.role))
        .filter(User.id == user_id)
        .first()
    )

def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    user = get_user_by_email(db, email)
    if not user:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user

def create_user(db: Session, user_in: UserCreate) -> User:
    # Check duplicate email
    existing = get_user_by_email(db, user_in.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"User with email '{user_in.email}' already exists.",
        )

    db_user = User(
        full_name=user_in.full_name,
        email=user_in.email.lower(),
        password_hash=get_password_hash(user_in.password),
        is_active=user_in.is_active,
    )
    db.add(db_user)
    db.flush()

    # Assign roles
    for r_name in user_in.role_names:
        role = db.query(Role).filter(Role.role_name == r_name.upper()).first()
        if role:
            user_role = UserRole(user_id=db_user.id, role_id=role.id)
            db.add(user_role)

    db.commit()
    db.refresh(db_user)
    return db_user

def list_users(db: Session, skip: int = 0, limit: int = 100) -> List[User]:
    return (
        db.query(User)
        .options(joinedload(User.user_roles).joinedload(UserRole.role))
        .offset(skip)
        .limit(limit)
        .all()
    )

def update_user_status(db: Session, user_id: str, is_active: bool) -> User:
    user = get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.is_active = is_active
    db.commit()
    db.refresh(user)
    return user

def seed_default_roles_and_users(db: Session):
    """
    Auto-seed default system roles and quick demo users for each persona.
    """
    # 1. Seed Roles
    for r_info in SYSTEM_ROLES:
        existing = db.query(Role).filter(Role.role_name == r_info["role_name"]).first()
        if not existing:
            new_role = Role(role_name=r_info["role_name"], description=r_info["description"])
            db.add(new_role)
    db.commit()

    # 2. Seed Default Accounts for each role
    demo_accounts = [
        {"name": "System Administrator", "email": "admin@smartport.com", "role": "ADMIN", "pw": "admin123"},
        {"name": "Sarah Chen (Ops Officer)", "email": "ops@smartport.com", "role": "OPERATIONS_OFFICER", "pw": "ops123"},
        {"name": "Marcus Vance (Yard Operator)", "email": "yard@smartport.com", "role": "YARD_OPERATOR", "pw": "yard123"},
        {"name": "David Miller (Gate Operator)", "email": "gate@smartport.com", "role": "GATE_OPERATOR", "pw": "gate123"},
        {"name": "Elena Rostova (Ops Manager)", "email": "manager@smartport.com", "role": "OPERATIONS_MANAGER", "pw": "manager123"},
    ]

    for acc in demo_accounts:
        user = db.query(User).filter(User.email == acc["email"]).first()
        if not user:
            role = db.query(Role).filter(Role.role_name == acc["role"]).first()
            new_user = User(
                full_name=acc["name"],
                email=acc["email"],
                password_hash=get_password_hash(acc["pw"]),
                is_active=True,
            )
            db.add(new_user)
            db.flush()
            if role:
                db.add(UserRole(user_id=new_user.id, role_id=role.id))
    db.commit()
