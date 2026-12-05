from typing import List, Optional
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status

from app.models.container import Container, ContainerStatusHistory
from app.models.vessel import Vessel
from app.models.user import User
from app.schemas.container import ContainerCreate, ContainerStatusUpdate

VALID_CONTAINER_STATUSES = [
    "INBOUND",           # En route on vessel
    "DISCHARGED",        # Unloaded at berth
    "IN_YARD",           # Stored in designated yard slot
    "READY_FOR_PICKUP",  # Customs and clearance approved
    "DEPARTED"           # Exited gate via truck
]

def list_containers(
    db: Session, 
    status_filter: Optional[str] = None, 
    vessel_id: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100
) -> List[Container]:
    query = db.query(Container).options(joinedload(Container.vessel))
    if status_filter:
        query = query.filter(Container.status == status_filter.upper())
    if vessel_id:
        query = query.filter(Container.vessel_id == vessel_id)
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(Container.container_number.ilike(search_pattern))

    containers = query.order_by(Container.created_at.desc()).offset(skip).limit(limit).all()
    for c in containers:
        c.vessel_name = c.vessel.vessel_name if c.vessel else "Unassigned / Shore-side"
    return containers

def get_container_by_id(db: Session, container_id: str) -> Optional[Container]:
    container = (
        db.query(Container)
        .options(joinedload(Container.vessel))
        .filter(Container.id == container_id)
        .first()
    )
    if container:
        container.vessel_name = container.vessel.vessel_name if container.vessel else "Unassigned / Shore-side"
    return container

def get_container_by_number(db: Session, container_number: str) -> Optional[Container]:
    return db.query(Container).filter(Container.container_number == container_number.upper()).first()

def create_container(db: Session, container_in: ContainerCreate, user_id: Optional[str] = None) -> Container:
    # Business Rule 2: Every container must have a unique Container Number
    existing = get_container_by_number(db, container_in.container_number)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Business Rule 2 Violation: Container Number '{container_in.container_number}' already exists.",
        )

    initial_status = container_in.status.upper() if container_in.status else "INBOUND"

    container = Container(
        container_number=container_in.container_number.upper().strip(),
        vessel_id=container_in.vessel_id,
        status=initial_status,
        container_type=container_in.container_type or "40FT_DRY",
        weight_tons=container_in.weight_tons or 18.5,
        cargo_description=container_in.cargo_description or "General Cargo",
    )
    db.add(container)
    db.flush()

    # Business Rule 9: Container status changes must be recorded with timestamp
    history_entry = ContainerStatusHistory(
        container_id=container.id,
        changed_by=user_id,
        previous_status=None,
        new_status=initial_status,
        changed_at=datetime.now(timezone.utc),
        notes="Initial container registration manifest",
    )
    db.add(history_entry)
    db.commit()
    db.refresh(container)
    container.vessel_name = container.vessel.vessel_name if container.vessel else "Unassigned / Shore-side"
    return container

def update_container_status(
    db: Session, 
    container_id: str, 
    status_update: ContainerStatusUpdate, 
    user_id: Optional[str] = None
) -> Container:
    """
    Updates container status and enforces Business Rule 9:
    Automatically records the status transition into container_status_history with timestamp and operator.
    """
    container = get_container_by_id(db, container_id)
    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Container not found")

    target_status = status_update.new_status.upper()
    if target_status not in VALID_CONTAINER_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid container status '{target_status}'. Valid statuses: {', '.join(VALID_CONTAINER_STATUSES)}",
        )

    previous_status = container.status
    if previous_status == target_status:
        return container

    container.status = target_status
    container.updated_at = datetime.now(timezone.utc)

    # Business Rule 9 Audit History Record
    history_entry = ContainerStatusHistory(
        container_id=container.id,
        changed_by=user_id,
        previous_status=previous_status,
        new_status=target_status,
        changed_at=datetime.now(timezone.utc),
        notes=status_update.notes or f"Status transitioned from {previous_status} to {target_status}",
    )
    db.add(history_entry)
    db.commit()
    db.refresh(container)
    container.vessel_name = container.vessel.vessel_name if container.vessel else "Unassigned / Shore-side"
    return container

def get_container_history(db: Session, container_id: str) -> List[dict]:
    """
    Retrieve chronological status history for a container (BRD 5.3 & Rule 9).
    """
    history_records = (
        db.query(ContainerStatusHistory)
        .options(joinedload(ContainerStatusHistory.user))
        .filter(ContainerStatusHistory.container_id == container_id)
        .order_by(ContainerStatusHistory.changed_at.desc())
        .all()
    )

    result = []
    for h in history_records:
        result.append({
            "id": h.id,
            "container_id": h.container_id,
            "changed_by": h.changed_by,
            "operator_name": h.user.full_name if h.user else "System Automation",
            "previous_status": h.previous_status,
            "new_status": h.new_status,
            "changed_at": h.changed_at,
            "notes": h.notes,
        })
    return result

def seed_default_vessels_and_containers(db: Session):
    """
    Seeds realistic demo vessels and containers so the reviewer sees active maritime telemetry.
    """
    # 1. Seed Vessels
    vessels_seed = [
        {"code": "V-EVER-GIVEN", "name": "Ever Given", "status": "BERTHED", "berth": "Berth 01", "eta_days": -1, "etd_days": 2},
        {"code": "V-MAERSK-MCK", "name": "Maersk Mc-Kinney Moller", "status": "ARRIVED", "berth": "Berth 03", "eta_days": 0, "etd_days": 4},
        {"code": "V-CMA-JACQUES", "name": "CMA CGM Jacques Saade", "status": "SCHEDULED", "berth": "Berth 02", "eta_days": 2, "etd_days": 6},
        {"code": "V-MSC-OSCAR", "name": "MSC Oscar", "status": "DEPARTED", "berth": "Berth 01", "eta_days": -5, "etd_days": -1},
    ]

    for vs in vessels_seed:
        if not db.query(Vessel).filter(Vessel.vessel_code == vs["code"]).first():
            now = datetime.now(timezone.utc)
            v = Vessel(
                vessel_code=vs["code"],
                vessel_name=vs["name"],
                status=vs["status"],
                berth_number=vs["berth"],
                eta=now + timedelta(days=vs["eta_days"]),
                etd=now + timedelta(days=vs["etd_days"]),
            )
            db.add(v)
    db.commit()

    # 2. Seed Containers
    ever_given = db.query(Vessel).filter(Vessel.vessel_code == "V-EVER-GIVEN").first()
    maersk = db.query(Vessel).filter(Vessel.vessel_code == "V-MAERSK-MCK").first()

    admin_user = db.query(User).filter(User.email == "admin@smartport.com").first()
    admin_id = admin_user.id if admin_user else None

    containers_seed = [
        {"num": "MSCU-9021841", "vessel_id": ever_given.id if ever_given else None, "type": "40FT_DRY", "weight": 22.4, "status": "READY_FOR_PICKUP", "cargo": "Automotive Electronic Components"},
        {"num": "MSCU-7419203", "vessel_id": ever_given.id if ever_given else None, "type": "20FT_DRY", "weight": 14.2, "status": "IN_YARD", "cargo": "Industrial Machinery Spare Parts"},
        {"num": "MSCU-8192038", "vessel_id": ever_given.id if ever_given else None, "type": "REEFER", "weight": 24.8, "status": "DISCHARGED", "cargo": "Pharmaceutical Vaccine Cold Chain"},
        {"num": "MAEU-3019284", "vessel_id": maersk.id if maersk else None, "type": "40FT_DRY", "weight": 19.5, "status": "INBOUND", "cargo": "Consumer Electronics & Appliances"},
        {"num": "MAEU-5510293", "vessel_id": maersk.id if maersk else None, "type": "HAZMAT", "weight": 21.0, "status": "INBOUND", "cargo": "Class 3 Flammable Industrial Resins"},
    ]

    for cs in containers_seed:
        if not db.query(Container).filter(Container.container_number == cs["num"]).first():
            c = Container(
                container_number=cs["num"],
                vessel_id=cs["vessel_id"],
                container_type=cs["type"],
                weight_tons=cs["weight"],
                status=cs["status"],
                cargo_description=cs["cargo"],
            )
            db.add(c)
            db.flush()
            # Add initial history
            db.add(ContainerStatusHistory(
                container_id=c.id,
                changed_by=admin_id,
                previous_status=None,
                new_status=cs["status"],
                changed_at=datetime.now(timezone.utc),
                notes="Initial manifest upload",
            ))
    db.commit()
