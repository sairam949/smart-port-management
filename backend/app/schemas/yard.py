from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field

class YardSlotBase(BaseModel):
    slot_code: str = Field(..., json_schema_extra={"example": "A-R01-S01"})
    yard_zone: str = Field(..., json_schema_extra={"example": "Zone A"})
    is_active: bool = True

class YardSlotCreate(YardSlotBase):
    pass

class CurrentContainerInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    container_number: str
    container_type: str
    weight_tons: float
    status: str

class YardSlotResponse(YardSlotBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: Optional[datetime] = None
    is_occupied: bool = False
    current_container: Optional[CurrentContainerInfo] = None
    allocated_at: Optional[datetime] = None

class AllocationRequest(BaseModel):
    container_id: str
    yard_slot_id: str

class RelocationRequest(BaseModel):
    container_id: str
    target_slot_id: str
    notes: Optional[str] = "Relocation to optimize yard stacking"

class AllocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    container_id: str
    yard_slot_id: str
    slot_code: str
    container_number: str
    allocated_at: datetime
    released_at: Optional[datetime] = None

class ZoneOccupancyMetric(BaseModel):
    yard_zone: str
    total_slots: int
    occupied_slots: int
    vacant_slots: int
    occupancy_rate: float

class YardSummary(BaseModel):
    total_slots: int
    total_occupied: int
    total_vacant: int
    overall_occupancy_rate: float
    zones: List[ZoneOccupancyMetric]
