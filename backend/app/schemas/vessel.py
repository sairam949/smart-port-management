from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field

class VesselBase(BaseModel):
    vessel_code: str = Field(..., json_schema_extra={"example": "V-EVER-GIVEN"})
    vessel_name: str = Field(..., json_schema_extra={"example": "Ever Given"})
    berth_number: Optional[str] = Field(None, json_schema_extra={"example": "Berth-04"})
    eta: Optional[datetime] = None
    etd: Optional[datetime] = None

class VesselCreate(VesselBase):
    status: Optional[str] = "SCHEDULED"

class VesselUpdate(BaseModel):
    vessel_name: Optional[str] = None
    status: Optional[str] = None
    berth_number: Optional[str] = None
    eta: Optional[datetime] = None
    etd: Optional[datetime] = None

class VesselResponse(VesselBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    status: str
    created_at: Optional[datetime] = None
    container_count: Optional[int] = 0
