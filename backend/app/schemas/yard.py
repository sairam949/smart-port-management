from datetime import datetime
import re
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field, field_validator

SLOT_CODE_PATTERN = re.compile(r"^[A-Z0-9-]{3,50}$")


class YardSlotBase(BaseModel):
    slot_code: str = Field(..., min_length=3, max_length=50, json_schema_extra={"example": "A-R01-S01"})
    yard_zone: str = Field(..., min_length=2, max_length=60, json_schema_extra={"example": "Zone A (Dry Cargo)"})
    is_active: bool = True


class YardSlotCreate(YardSlotBase):
    @field_validator("slot_code")
    @classmethod
    def validate_slot_code(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not SLOT_CODE_PATTERN.match(cleaned):
            raise ValueError("Slot code must be 3–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("yard_zone")
    @classmethod
    def validate_yard_zone(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Yard zone must be at least 2 characters.")
        return cleaned


class YardZoneBulkCreate(BaseModel):
    yard_zone: str = Field(..., min_length=2, max_length=60, json_schema_extra={"example": "Zone D (Export Buffer)"})
    prefix: str = Field(..., min_length=1, max_length=10, json_schema_extra={"example": "D"})
    rows: int = Field(2, ge=1, le=10)
    slots_per_row: int = Field(4, ge=1, le=12)

    @field_validator("yard_zone")
    @classmethod
    def clean_zone(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Zone name must be at least 2 characters.")
        return cleaned

    @field_validator("prefix")
    @classmethod
    def clean_prefix(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not re.match(r"^[A-Z0-9-]{1,10}$", cleaned):
            raise ValueError("Block prefix must be 1–10 letters, numbers, or hyphens.")
        return cleaned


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
    container_id: str = Field(..., min_length=1, max_length=36)
    yard_slot_id: str = Field(..., min_length=1, max_length=36)

    @field_validator("container_id", "yard_slot_id")
    @classmethod
    def clean_ids(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Selection is required.")
        return cleaned


class RelocationRequest(BaseModel):
    container_id: str = Field(..., min_length=1, max_length=36)
    target_slot_id: str = Field(..., min_length=1, max_length=36)
    notes: Optional[str] = Field("Relocation to optimize yard stacking", max_length=255)

    @field_validator("container_id", "target_slot_id")
    @classmethod
    def clean_ids(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Selection is required.")
        return cleaned

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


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
