from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field

class TruckBase(BaseModel):
    truck_number: str = Field(..., json_schema_extra={"example": "TRK-9821-NJ"})
    driver_name: str = Field(..., json_schema_extra={"example": "John Doe"})
    company_name: Optional[str] = Field(None, json_schema_extra={"example": "Apex Freight Logistics"})

class TruckCreate(TruckBase):
    pass

class TruckResponse(TruckBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: Optional[datetime] = None

class GateInRequest(BaseModel):
    truck_number: str
    driver_name: str
    company_name: Optional[str] = None
    container_number: Optional[str] = None
    notes: Optional[str] = "Standard entry inspection passed"

class GateOutRequest(BaseModel):
    transaction_id: Optional[str] = None
    truck_number: Optional[str] = None
    container_number: Optional[str] = None
    notes: Optional[str] = "Cargo dispatch released at terminal exit"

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
