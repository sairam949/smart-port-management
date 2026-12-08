from datetime import datetime
import re
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

VALID_VESSEL_STATUSES = {"SCHEDULED", "ARRIVED", "BERTHED", "DEPARTED"}
CODE_PATTERN = re.compile(r"^[A-Z0-9-]{3,50}$")


class VesselBase(BaseModel):
    vessel_code: str = Field(..., min_length=3, max_length=50, json_schema_extra={"example": "V-EVER-GIVEN"})
    vessel_name: str = Field(..., min_length=2, max_length=100, json_schema_extra={"example": "Ever Given"})
    berth_number: Optional[str] = Field(None, max_length=20, json_schema_extra={"example": "Berth 01"})
    eta: Optional[datetime] = None
    etd: Optional[datetime] = None


class VesselCreate(VesselBase):
    status: Optional[str] = "SCHEDULED"

    @field_validator("vessel_code")
    @classmethod
    def validate_vessel_code(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not CODE_PATTERN.match(cleaned):
            raise ValueError("Vessel code must be 3–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("vessel_name")
    @classmethod
    def validate_vessel_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Vessel name must be at least 2 characters.")
        return cleaned

    @field_validator("berth_number")
    @classmethod
    def clean_berth(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.eta and self.etd and self.etd < self.eta:
            raise ValueError("Estimated departure (ETD) cannot be earlier than arrival (ETA).")
        return self

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> str:
        if not v:
            return "SCHEDULED"
        cleaned = v.strip().upper()
        if cleaned not in VALID_VESSEL_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(sorted(VALID_VESSEL_STATUSES))}")
        return cleaned


class VesselUpdate(BaseModel):
    vessel_name: Optional[str] = Field(None, min_length=2, max_length=100)
    status: Optional[str] = None
    berth_number: Optional[str] = Field(None, max_length=20)
    eta: Optional[datetime] = None
    etd: Optional[datetime] = None

    @field_validator("vessel_name")
    @classmethod
    def clean_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Vessel name must be at least 2 characters.")
        return cleaned

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip().upper()
        if cleaned not in VALID_VESSEL_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(sorted(VALID_VESSEL_STATUSES))}")
        return cleaned


class VesselResponse(VesselBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    status: str
    created_at: Optional[datetime] = None
    container_count: Optional[int] = 0
