from datetime import datetime
import re
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field, field_validator

VALID_CONTAINER_STATUSES = {"INBOUND", "DISCHARGED", "IN_YARD", "READY_FOR_PICKUP", "DEPARTED"}
VALID_CONTAINER_TYPES = {"20FT_DRY", "40FT_DRY", "REEFER", "HAZMAT"}
CONTAINER_NUM_PATTERN = re.compile(r"^[A-Z0-9-]{4,50}$")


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
    container_number: str = Field(..., min_length=4, max_length=50, json_schema_extra={"example": "MSCU-9281745"})
    vessel_id: Optional[str] = None
    container_type: Optional[str] = "40FT_DRY"
    weight_tons: Optional[float] = Field(18.5, gt=0, le=100)
    cargo_description: Optional[str] = Field(None, max_length=255)


class ContainerCreate(ContainerBase):
    status: Optional[str] = "INBOUND"

    @field_validator("container_number")
    @classmethod
    def validate_container_number(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not CONTAINER_NUM_PATTERN.match(cleaned):
            raise ValueError("Container number must be 4–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("container_type")
    @classmethod
    def validate_container_type(cls, v: Optional[str]) -> str:
        if not v:
            return "40FT_DRY"
        cleaned = v.strip().upper()
        if cleaned not in VALID_CONTAINER_TYPES:
            raise ValueError(f"Container type must be one of: {', '.join(sorted(VALID_CONTAINER_TYPES))}")
        return cleaned

    @field_validator("cargo_description")
    @classmethod
    def clean_cargo_description(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> str:
        if not v:
            return "INBOUND"
        cleaned = v.strip().upper()
        if cleaned not in VALID_CONTAINER_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(sorted(VALID_CONTAINER_STATUSES))}")
        return cleaned


class ContainerUpdate(BaseModel):
    vessel_id: Optional[str] = None
    container_type: Optional[str] = None
    weight_tons: Optional[float] = Field(None, gt=0, le=100)
    cargo_description: Optional[str] = Field(None, max_length=255)

    @field_validator("container_type")
    @classmethod
    def validate_type(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip().upper()
        if cleaned not in VALID_CONTAINER_TYPES:
            raise ValueError(f"Container type must be one of: {', '.join(sorted(VALID_CONTAINER_TYPES))}")
        return cleaned


class ContainerStatusUpdate(BaseModel):
    new_status: str = Field(..., json_schema_extra={"example": "READY_FOR_PICKUP"})
    notes: Optional[str] = Field(None, max_length=500, json_schema_extra={"example": "Customs inspection cleared"})

    @field_validator("new_status")
    @classmethod
    def validate_new_status(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if cleaned not in VALID_CONTAINER_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(sorted(VALID_CONTAINER_STATUSES))}")
        return cleaned

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class ContainerResponse(ContainerBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    status: str
    vessel_name: Optional[str] = None
    yard_slot_code: Optional[str] = None
    yard_zone: Optional[str] = None
    current_location: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class TrackingAllocationItem(BaseModel):
    id: str
    slot_code: str
    yard_zone: str
    allocated_at: datetime
    released_at: Optional[datetime] = None
    is_active: bool


class TrackingGateItem(BaseModel):
    id: str
    truck_number: str
    driver_name: str
    company_name: Optional[str] = None
    gate_in_at: datetime
    gate_out_at: Optional[datetime] = None
    is_completed: bool


class TrackingVesselInfo(BaseModel):
    id: str
    vessel_code: str
    vessel_name: str
    berth_number: Optional[str] = None
    status: str
    eta: Optional[datetime] = None
    etd: Optional[datetime] = None


class ContainerTrackingResponse(BaseModel):
    container: ContainerResponse
    vessel: Optional[TrackingVesselInfo] = None
    active_allocation: Optional[TrackingAllocationItem] = None
    allocation_history: List[TrackingAllocationItem] = []
    gate_transactions: List[TrackingGateItem] = []
    status_history: List[StatusHistoryResponse] = []
