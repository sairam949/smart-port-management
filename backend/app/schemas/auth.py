from datetime import datetime
import re
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

VALID_ROLES = {
    "ADMIN",
    "OPERATIONS_OFFICER",
    "YARD_OPERATOR",
    "GATE_OPERATOR",
    "OPERATIONS_MANAGER",
}
NAME_PATTERN = re.compile(r"^[A-Za-z][A-Za-z\s.'-]{1,99}$")


class RoleBase(BaseModel):
    role_name: str
    description: Optional[str] = None


class RoleResponse(RoleBase):
    model_config = ConfigDict(from_attributes=True)
    id: str


class UserBase(BaseModel):
    email: EmailStr = Field(..., description="User email address")
    full_name: str = Field(..., min_length=2, max_length=100)
    employee_id: Optional[str] = Field(None, max_length=50)
    is_active: bool = True

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        if isinstance(v, str):
            return v.strip().lower()
        return v


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=128)
    role_names: List[str] = Field(default_factory=lambda: ["OPERATIONS_OFFICER"], min_length=1)

    @field_validator("employee_id")
    @classmethod
    def clean_employee_id(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().upper()
        if not re.match(r"^[A-Z0-9-]{2,50}$", cleaned):
            raise ValueError("Employee ID must be 2–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        if not NAME_PATTERN.match(cleaned):
            raise ValueError("Full name must start with a letter and contain only letters, spaces, '.', '-', or '''.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Password cannot be blank or whitespace only.")
        return v

    @field_validator("role_names")
    @classmethod
    def validate_roles(cls, v: List[str]) -> List[str]:
        if not v:
            raise ValueError("At least one role must be assigned.")
        normalized = [r.strip().upper() for r in v if r and r.strip()]
        invalid = [r for r in normalized if r not in VALID_ROLES]
        if invalid:
            raise ValueError(f"Invalid role(s): {', '.join(invalid)}")
        return normalized


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=100)
    is_active: Optional[bool] = None
    role_names: Optional[List[str]] = None

    @field_validator("full_name")
    @classmethod
    def validate_optional_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not NAME_PATTERN.match(cleaned):
            raise ValueError("Full name must start with a letter and contain only valid name characters.")
        return cleaned

    @field_validator("role_names")
    @classmethod
    def validate_optional_roles(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return None
        if not v:
            raise ValueError("At least one role must be assigned.")
        normalized = [r.strip().upper() for r in v if r and r.strip()]
        invalid = [r for r in normalized if r not in VALID_ROLES]
        if invalid:
            raise ValueError(f"Invalid role(s): {', '.join(invalid)}")
        return normalized


class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    roles: List[str] = []
    created_by: Optional[str] = None
    created_at: Optional[datetime] = None


class AdminRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    employee_id: Optional[str] = Field(None, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("employee_id")
    @classmethod
    def clean_admin_employee_id(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().upper()
        if not re.match(r"^[A-Z0-9-]{2,50}$", cleaned):
            raise ValueError("Employee ID must be 2–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def normalize_admin_email(cls, v: str) -> str:
        if isinstance(v, str):
            return v.strip().lower()
        return v

    @field_validator("full_name")
    @classmethod
    def validate_admin_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        if not NAME_PATTERN.match(cleaned):
            raise ValueError("Full name must start with a letter and contain only letters, spaces, '.', '-', or '''.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_admin_password(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Password cannot be blank or whitespace only.")
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if not re.search(r"[A-Z]", v) or not re.search(r"[a-z]", v) or not re.search(r"[0-9]", v) or not re.search(r"[^A-Za-z0-9]", v):
            raise ValueError("Password must include uppercase, lowercase, number, and special character.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_login_email(cls, v: str) -> str:
        if isinstance(v, str):
            return v.strip().lower()
        return v


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class TokenPayload(BaseModel):
    sub: Optional[str] = None
    roles: List[str] = []
    exp: Optional[int] = None


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=100)
    current_password: Optional[str] = Field(None, max_length=128)
    new_password: Optional[str] = Field(None, min_length=6, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_profile_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2 or not NAME_PATTERN.match(cleaned):
            raise ValueError("Full name must start with a letter and contain only valid name characters.")
        return cleaned

    @field_validator("new_password")
    @classmethod
    def validate_new_pw(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        if not v.strip():
            raise ValueError("New password cannot be blank.")
        return v
