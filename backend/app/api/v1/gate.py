from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.models.gate import Truck
from app.schemas.gate import (
    TruckCreate,
    TruckResponse,
    GateInRequest,
    GateOutRequest,
    PickupValidationResponse,
    GateTransactionResponse
)
from app.services.gate_service import (
    get_or_create_truck,
    process_gate_in,
    validate_pickup_eligibility,
    process_gate_out,
    list_gate_transactions
)
from app.api.deps import require_roles, get_current_user
from app.services.user_service import get_workspace_owner_id

# Gate operations accessible to Gate Operators, Operations Managers, and Admins
router = APIRouter(
    prefix="/gate",
    tags=["Truck Gate Operations (BRD 5.5)"],
    dependencies=[Depends(require_roles(["ADMIN", "GATE_OPERATOR", "OPERATIONS_MANAGER"]))],
)

@router.get("/transactions", response_model=List[GateTransactionResponse])
def get_transactions(
    active_only: bool = False,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List truck movements through port gates (active inside vs departed).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return list_gate_transactions(db, active_only=active_only, limit=limit, owner_id=owner_id)

@router.get("/trucks", response_model=List[TruckResponse])
def get_trucks(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    List registered freight trucks authorized for port access.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    owner_filter = Truck.owner_id.is_(None) if owner_id is None else Truck.owner_id == owner_id
    return db.query(Truck).filter(owner_filter).order_by(Truck.created_at.desc()).limit(100).all()

@router.post("/in", response_model=GateTransactionResponse, status_code=status.HTTP_201_CREATED)
def record_gate_in(
    req: GateInRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Record truck arrival and gate-in pass (BRD 5.5).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    tx = process_gate_in(db, req=req, user_id=current_user.id, owner_id=owner_id)
    return {
        "id": tx.id,
        "truck_id": tx.truck_id,
        "truck_number": tx.truck.truck_number,
        "driver_name": tx.truck.driver_name,
        "container_id": tx.container_id,
        "container_number": tx.container.container_number if tx.container else "Bobtail / Empty Entry",
        "operator_name": current_user.full_name,
        "gate_in_at": tx.gate_in_at,
        "gate_out_at": tx.gate_out_at,
        "is_completed": False,
        "dwell_minutes": 0,
        "notes": tx.notes,
    }

@router.get("/validate-pickup/{container_number}", response_model=PickupValidationResponse)
def check_pickup_eligibility(
    container_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Verify container release eligibility before dispatch (BRD 5.5, enforces Business Rules 5 & 6).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return validate_pickup_eligibility(db, container_number=container_number, owner_id=owner_id)

@router.post("/out", response_model=GateTransactionResponse)
def record_gate_out(
    req: GateOutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Record truck exit after operational activities (BRD 5.5).
    Enforces:
    - Business Rule 10: Must have an open Gate-In record.
    - Business Rule 5 & 6: Released only if marked 'Ready for Pickup'.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    tx = process_gate_out(db, req=req, user_id=current_user.id, owner_id=owner_id)
    dwell_min = int((tx.gate_out_at - tx.gate_in_at).total_seconds() / 60) if tx.gate_out_at and tx.gate_in_at else None
    return {
        "id": tx.id,
        "truck_id": tx.truck_id,
        "truck_number": tx.truck.truck_number,
        "driver_name": tx.truck.driver_name,
        "container_id": tx.container_id,
        "container_number": tx.container.container_number if tx.container else "Bobtail / Empty Exit",
        "operator_name": current_user.full_name,
        "gate_in_at": tx.gate_in_at,
        "gate_out_at": tx.gate_out_at,
        "is_completed": True,
        "dwell_minutes": dwell_min,
        "notes": tx.notes,
    }
