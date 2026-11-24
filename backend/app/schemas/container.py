from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field

class StatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    container_id: str
    changed_by: Optional[str] = None
    operator_name: Optional[str] = None
    previous_status: Optional[str] = None
    new_status: str
    changed_at: datetime
    notes: Optional[str] = None

class ContainerBase(BaseModel):
    container_number: str = Field(..., json_schema_extra={"example": "MSCU-9281745"})
    vessel_id: Optional[str] = None
    container_type: Optional[str] = "40FT_DRY"
    weight_tons: Optional[float] = 18.5
    cargo_description: Optional[str] = None

class ContainerCreate(ContainerBase):
    status: Optional[str] = "INBOUND"

class ContainerUpdate(BaseModel):
    vessel_id: Optional[str] = None
    container_type: Optional[str] = None
    weight_tons: Optional[float] = None
    cargo_description: Optional[str] = None

class ContainerStatusUpdate(BaseModel):
    new_status: str = Field(..., json_schema_extra={"example": "READY_FOR_PICKUP"})
    notes: Optional[str] = Field(None, json_schema_extra={"example": "Customs inspection cleared"})

class ContainerResponse(ContainerBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    status: str
    vessel_name: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
