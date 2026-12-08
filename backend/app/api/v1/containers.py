from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.container import (
    ContainerCreate, 
    ContainerResponse, 
    ContainerStatusUpdate, 
    StatusHistoryResponse,
    ContainerTrackingResponse,
)
from app.services.container_service import (
    list_containers,
    get_container_by_id,
    create_container,
    update_container_status,
    get_container_history,
    get_container_tracking,
)
from app.api.deps import require_roles, get_current_user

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
):
    """
    Retrieve containers with filtering by status, vessel, or container number search (BRD 5.3).
    """
    return list_containers(db, status_filter=status, vessel_id=vessel_id, search=search, skip=skip, limit=limit)

@router.get("/{container_id}", response_model=ContainerResponse)
def get_single_container(container_id: str, db: Session = Depends(get_db)):
    """
    Retrieve container details by unique ID.
    """
    container = get_container_by_id(db, container_id=container_id)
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
    return create_container(db, container_in=container_in, user_id=current_user.id)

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
    return update_container_status(
        db, 
        container_id=container_id, 
        status_update=status_update, 
        user_id=current_user.id
    )

@router.get("/{container_id}/history", response_model=List[StatusHistoryResponse])
def get_container_audit_history(
    container_id: str,
    db: Session = Depends(get_db),
):
    """
    Retrieve chronological audit trail of all status updates for a container (BRD 5.3 & Rule 9).
    """
    return get_container_history(db, container_id=container_id)


@router.get("/{container_id}/tracking", response_model=ContainerTrackingResponse)
def track_container_by_id(
    container_id: str,
    db: Session = Depends(get_db),
):
    """
    Retrieve complete live tracking dossier (vessel, yard slot, gate movement, status history).
    """
    return get_container_tracking(db, container_id=container_id)


@router.get("/track/{container_number}", response_model=ContainerTrackingResponse)
def track_container_by_number(
    container_number: str,
    db: Session = Depends(get_db),
):
    """
    Retrieve complete live tracking dossier by container number.
    """
    return get_container_tracking(db, container_number=container_number)
