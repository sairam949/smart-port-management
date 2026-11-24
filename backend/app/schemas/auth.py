from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field

class RoleBase(BaseModel):
    role_name: str
    description: Optional[str] = None

class RoleResponse(RoleBase):
    model_config = ConfigDict(from_attributes=True)
    id: str

class UserBase(BaseModel):
    email: str = Field(..., description="User email address")
    full_name: str
    is_active: bool = True

class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    role_names: List[str] = Field(default_factory=lambda: ["OPERATIONS_OFFICER"])

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    role_names: Optional[List[str]] = None

class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    roles: List[str] = []
    created_at: Optional[datetime] = None

class LoginRequest(BaseModel):
    email: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    roles: List[str] = []
    exp: Optional[int] = None
