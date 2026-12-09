from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.yard import (
    YardSlotCreate,
    YardZoneBulkCreate,
    YardSlotResponse,
    AllocationRequest,
    RelocationRequest,
    AllocationResponse,
    YardSummary
)
from app.services.yard_service import (
    list_yard_slots,
    create_yard_slot,
    create_yard_zone_bulk,
    seed_yard_slots_for_workspace,
    toggle_yard_slot_active,
    allocate_container_to_slot,
    relocate_container,
    release_container_slot,
    get_yard_summary
)
from app.api.deps import require_roles, get_current_user
from app.services.user_service import get_workspace_owner_id

# Yard operations accessible to Yard Operators, Operations Managers, and Admins
router = APIRouter(
    prefix="/yard",
    tags=["Yard Storage & Slot Allocation (BRD 5.4)"],
    dependencies=[Depends(require_roles(["ADMIN", "YARD_OPERATOR", "OPERATIONS_MANAGER"]))],
)

@router.get("/slots", response_model=List[YardSlotResponse])
def get_slots(
    zone: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List yard storage slots with live occupancy and active container details (BRD 5.4).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return list_yard_slots(db, zone=zone, owner_id=owner_id)

@router.get("/summary", response_model=YardSummary)
def get_occupancy_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Retrieve aggregated yard occupancy and zone utilization metrics.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return get_yard_summary(db, owner_id=owner_id)

@router.post("/slots", response_model=YardSlotResponse, status_code=status.HTTP_201_CREATED)
def register_yard_slot(
    slot_in: YardSlotCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMIN", "YARD_OPERATOR"]))
):
    """
    Define a new storage slot within the container yard.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    slot = create_yard_slot(db, slot_in=slot_in, owner_id=owner_id)
    return {
        "id": slot.id,
        "slot_code": slot.slot_code,
        "yard_zone": slot.yard_zone,
        "is_active": slot.is_active,
        "created_at": slot.created_at,
        "is_occupied": False,
        "current_container": None,
        "allocated_at": None
    }


@router.patch("/slots/{slot_id}/status", response_model=YardSlotResponse)
def set_yard_slot_status(
    slot_id: str,
    is_active: bool,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMIN", "YARD_OPERATOR"])),
):
    """
    Toggle yard slot active / maintenance status.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return toggle_yard_slot_active(db, slot_id=slot_id, is_active=is_active, owner_id=owner_id)


@router.post("/zones/bulk", status_code=status.HTTP_201_CREATED)
def create_zone_slots_bulk(
    zone_in: YardZoneBulkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMIN"])),
):
    """
    Admin-only: Create a fixed block of yard slots for a physical location at once.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    created = create_yard_zone_bulk(
        db,
        yard_zone=zone_in.yard_zone,
        prefix=zone_in.prefix,
        rows=zone_in.rows,
        slots_per_row=zone_in.slots_per_row,
        owner_id=owner_id,
    )
    return {"created_slots": created, "yard_zone": zone_in.yard_zone}


@router.post("/initialize-standard", status_code=status.HTTP_201_CREATED)
def initialize_standard_yard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMIN"])),
):
    """
    Admin-only: Provision the standard 28 fixed physical yard slots for this port workspace.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    created = seed_yard_slots_for_workspace(db, owner_id=owner_id)
    return {"created_slots": created}

@router.post("/allocate", response_model=AllocationResponse, status_code=status.HTTP_201_CREATED)
def allocate_slot(
    alloc_req: AllocationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Allocate container to available storage slot.
    Enforces:
    - BRD Rule 3: Slot holds max 1 container
    - BRD Rule 4: Assigned only to available slots
    - BRD Rule 11: Container cannot hold multiple slots simultaneously
    """
    alloc = allocate_container_to_slot(
        db,
        container_id=alloc_req.container_id,
        yard_slot_id=alloc_req.yard_slot_id,
        user_id=current_user.id
    )
    return {
        "id": alloc.id,
        "container_id": alloc.container_id,
        "yard_slot_id": alloc.yard_slot_id,
        "slot_code": alloc.yard_slot.slot_code,
        "container_number": alloc.container.container_number,
        "allocated_at": alloc.allocated_at,
        "released_at": alloc.released_at,
    }

@router.post("/relocate", response_model=AllocationResponse)
def relocate(
    reloc_req: RelocationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Transfer container between storage locations atomically, freeing the prior slot and booking the new slot.
    """
    alloc = relocate_container(
        db,
        container_id=reloc_req.container_id,
        target_slot_id=reloc_req.target_slot_id,
        user_id=current_user.id,
        notes=reloc_req.notes
    )
    return {
        "id": alloc.id,
        "container_id": alloc.container_id,
        "yard_slot_id": alloc.yard_slot_id,
        "slot_code": alloc.yard_slot.slot_code,
        "container_number": alloc.container.container_number,
        "allocated_at": alloc.allocated_at,
        "released_at": alloc.released_at,
    }

@router.post("/release/{container_id}")
def release_slot(
    container_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Release slot occupied by container.
    """
    success = release_container_slot(db, container_id=container_id)
    return {"success": success, "message": "Slot released successfully."}
