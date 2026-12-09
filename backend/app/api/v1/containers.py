from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.container import (
    ContainerCreate, 
    ContainerUpdate,
    ContainerResponse, 
    ContainerStatusUpdate, 
    StatusHistoryResponse,
    ContainerTrackingResponse,
)
from app.services.container_service import (
    list_containers,
    get_container_by_id,
    create_container,
    update_container_details,
    update_container_status,
    get_container_history,
    get_container_tracking,
)
from app.api.deps import require_roles, get_current_user
from app.services.user_service import get_workspace_owner_id

# Container management is accessible to Operations Officers, Yard Operators, Gate Operators, Managers, and Admins
router = APIRouter(
    prefix="/containers",
    tags=["Container Management (BRD 5.3)"],
    dependencies=[Depends(require_roles(["ADMIN", "OPERATIONS_OFFICER", "YARD_OPERATOR", "GATE_OPERATOR", "OPERATIONS_MANAGER"]))],
)

@router.get("", response_model=List[ContainerResponse])
def get_all_containers(
    status: Optional[str] = None,
    vessel_id: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve containers with filtering by status, vessel, or container number search (BRD 5.3).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return list_containers(db, status_filter=status, vessel_id=vessel_id, search=search, owner_id=owner_id, skip=skip, limit=limit)

@router.get("/{container_id}", response_model=ContainerResponse)
def get_single_container(container_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Retrieve container details by unique ID.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    container = get_container_by_id(db, container_id=container_id, owner_id=owner_id)
    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Container not found")
    return container

@router.post("", response_model=ContainerResponse, status_code=status.HTTP_201_CREATED)
def register_container_manifest(
    container_in: ContainerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Register new container record (BRD 5.3, enforces Business Rule 2: unique Container Number).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return create_container(db, container_in=container_in, user_id=current_user.id, owner_id=owner_id)


@router.patch("/{container_id}", response_model=ContainerResponse)
def edit_container_manifest(
    container_id: str,
    container_update: ContainerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update container vessel assignment, type, weight, or cargo description.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return update_container_details(
        db,
        container_id=container_id,
        container_update=container_update,
        owner_id=owner_id,
    )

@router.patch("/{container_id}/status", response_model=ContainerResponse)
def change_container_status(
    container_id: str,
    status_update: ContainerStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update container status stage.
    Enforces Business Rule 9: Automatically records transition in container_status_history with timestamp.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return update_container_status(
        db, 
        container_id=container_id, 
        status_update=status_update, 
        user_id=current_user.id,
        owner_id=owner_id,
    )

@router.get("/{container_id}/history", response_model=List[StatusHistoryResponse])
def get_container_audit_history(
    container_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve chronological audit trail of all status updates for a container (BRD 5.3 & Rule 9).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    if not get_container_by_id(db, container_id=container_id, owner_id=owner_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Container not found")
    return get_container_history(db, container_id=container_id)


@router.get("/{container_id}/tracking", response_model=ContainerTrackingResponse)
def track_container_by_id(
    container_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve complete live tracking dossier (vessel, yard slot, gate movement, status history).
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return get_container_tracking(db, container_id=container_id, owner_id=owner_id)


@router.get("/track/{container_number}", response_model=ContainerTrackingResponse)
def track_container_by_number(
    container_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve complete live tracking dossier by container number.
    """
    owner_id = get_workspace_owner_id(db, current_user)
    return get_container_tracking(db, container_number=container_number, owner_id=owner_id)
