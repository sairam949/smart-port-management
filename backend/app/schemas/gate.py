from datetime import datetime
import re
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

PLATE_PATTERN = re.compile(r"^[A-Z0-9-]{3,50}$")
CONTAINER_PATTERN = re.compile(r"^[A-Z0-9-]{4,50}$")
DRIVER_NAME_PATTERN = re.compile(r"^[A-Za-z][A-Za-z\s.'-]{1,99}$")


class TruckBase(BaseModel):
    truck_number: str = Field(..., min_length=3, max_length=50, json_schema_extra={"example": "TRK-9821-NJ"})
    driver_name: str = Field(..., min_length=2, max_length=100, json_schema_extra={"example": "John Doe"})
    company_name: Optional[str] = Field(None, max_length=100, json_schema_extra={"example": "Apex Freight Logistics"})


class TruckCreate(TruckBase):
    @field_validator("truck_number")
    @classmethod
    def validate_truck_number(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not PLATE_PATTERN.match(cleaned):
            raise ValueError("Truck plate number must be 3–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("driver_name")
    @classmethod
    def validate_driver_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not DRIVER_NAME_PATTERN.match(cleaned):
            raise ValueError("Driver name must start with a letter and contain only valid name characters.")
        return cleaned

    @field_validator("company_name")
    @classmethod
    def clean_company(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class TruckResponse(TruckBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: Optional[datetime] = None


class GateInRequest(BaseModel):
    truck_number: str = Field(..., min_length=3, max_length=50)
    driver_name: str = Field(..., min_length=2, max_length=100)
    company_name: Optional[str] = Field(None, max_length=100)
    container_number: Optional[str] = Field(None, max_length=50)
    notes: Optional[str] = Field("Standard entry inspection passed", max_length=255)

    @field_validator("truck_number")
    @classmethod
    def validate_truck(cls, v: str) -> str:
        cleaned = v.strip().upper()
        if not PLATE_PATTERN.match(cleaned):
            raise ValueError("Truck plate number must be 3–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("driver_name")
    @classmethod
    def validate_driver(cls, v: str) -> str:
        cleaned = v.strip()
        if not DRIVER_NAME_PATTERN.match(cleaned):
            raise ValueError("Driver name must start with a letter and contain only valid name characters.")
        return cleaned

    @field_validator("company_name", "notes")
    @classmethod
    def clean_optional_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @field_validator("container_number")
    @classmethod
    def validate_optional_container(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().upper()
        if not CONTAINER_PATTERN.match(cleaned):
            raise ValueError("Container number must be 4–50 characters using letters, numbers, or hyphens.")
        return cleaned


class GateOutRequest(BaseModel):
    transaction_id: Optional[str] = Field(None, max_length=36)
    truck_number: Optional[str] = Field(None, max_length=50)
    container_number: Optional[str] = Field(None, max_length=50)
    notes: Optional[str] = Field("Cargo dispatch released at terminal exit", max_length=255)

    @field_validator("truck_number")
    @classmethod
    def validate_optional_truck(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().upper()
        if not PLATE_PATTERN.match(cleaned):
            raise ValueError("Truck plate number must be 3–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @field_validator("container_number")
    @classmethod
    def validate_optional_container(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().upper()
        if not CONTAINER_PATTERN.match(cleaned):
            raise ValueError("Container number must be 4–50 characters using letters, numbers, or hyphens.")
        return cleaned

    @model_validator(mode="after")
    def require_tx_or_truck(self):
        if not (self.transaction_id and self.transaction_id.strip()) and not self.truck_number:
            raise ValueError("Either an active gate transaction or truck plate number is required.")
        return self


class PickupValidationResponse(BaseModel):
    is_eligible: bool
    container_number: str
    current_status: str
    validation_code: str
    message: str
    cargo_description: Optional[str] = None
    yard_location: Optional[str] = None


class GateTransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    truck_id: str
    truck_number: str
    driver_name: str
    container_id: Optional[str] = None
    container_number: Optional[str] = None
    operator_name: Optional[str] = None
    gate_in_at: datetime
    gate_out_at: Optional[datetime] = None
    is_completed: bool = False
    dwell_minutes: Optional[int] = None
    notes: Optional[str] = None
