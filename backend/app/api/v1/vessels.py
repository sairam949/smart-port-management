from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.vessel import VesselCreate, VesselUpdate, VesselResponse
from app.services.vessel_service import (
    list_vessels,
    get_vessel_by_id,
    create_vessel,
    update_vessel,
    delete_vessel,
)
from app.api.deps import require_roles, get_current_user
from app.services.user_service import get_workspace_owner_id

# Vessel operations are accessible to Operations Officers, Operations Managers, and Admins
router = APIRouter(
    prefix="/vessels",
    tags=["Vessel Operations (BRD 5.2)"],
    dependencies=[Depends(require_roles(["ADMIN", "OPERATIONS_OFFICER", "OPERATIONS_MANAGER"]))],
)

@router.get("", response_model=List[VesselResponse])
def get_vessels(
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Search and list vessel schedules with current operational stages (BRD 5.2).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return list_vessels(db, status_filter=status, search=search, owner_id=owner_id)

@router.get("/{vessel_id}", response_model=VesselResponse)
def get_vessel(vessel_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Retrieve vessel details by unique ID.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return get_vessel_by_id(db, vessel_id=vessel_id, owner_id=owner_id)

@router.post("", response_model=VesselResponse, status_code=status.HTTP_201_CREATED)
def register_new_vessel(
    vessel_in: VesselCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Register new vessel schedule (BRD 5.2, enforces Business Rule 1: unique Vessel Code).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return create_vessel(db, vessel_in=vessel_in, owner_id=owner_id)

@router.patch("/{vessel_id}", response_model=VesselResponse)
def modify_vessel_status(
    vessel_id: str,
    vessel_update: VesselUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update vessel status (SCHEDULED -> ARRIVED -> BERTHED -> DEPARTED).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return update_vessel(db, vessel_id=vessel_id, vessel_update=vessel_update, owner_id=owner_id)

@router.delete("/{vessel_id}", status_code=status.HTTP_200_OK)
def remove_vessel(
    vessel_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMIN", "OPERATIONS_OFFICER"])),
):
    """
    Delete vessel record while strictly keeping all associated containers (Business Rule 7).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return delete_vessel(db, vessel_id=vessel_id, owner_id=owner_id)
