from typing import List, Optional
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.vessel import Vessel
from app.models.container import Container
from app.schemas.vessel import VesselCreate, VesselUpdate

def _owner_filter(owner_id: Optional[str]):
    return Vessel.owner_id.is_(None) if owner_id is None else Vessel.owner_id == owner_id

def list_vessels(db: Session, status_filter: Optional[str] = None, search: Optional[str] = None, owner_id: Optional[str] = None) -> List[Vessel]:
    query = db.query(Vessel).filter(_owner_filter(owner_id))
    if status_filter:
        query = query.filter(Vessel.status == status_filter.upper())
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (Vessel.vessel_code.ilike(search_pattern)) | 
            (Vessel.vessel_name.ilike(search_pattern))
        )
    vessels = query.order_by(Vessel.created_at.desc()).all()
    # Attach container count dynamically
    for v in vessels:
        v.container_count = db.query(Container).filter(Container.vessel_id == v.id).count()
    return vessels

def get_vessel_by_id(db: Session, vessel_id: str, owner_id: Optional[str] = None) -> Optional[Vessel]:
    vessel = db.query(Vessel).filter(Vessel.id == vessel_id, _owner_filter(owner_id)).first()
    if vessel:
        vessel.container_count = db.query(Container).filter(Container.vessel_id == vessel.id).count()
    return vessel

def get_vessel_by_code(db: Session, vessel_code: str, owner_id: Optional[str] = None) -> Optional[Vessel]:
    return db.query(Vessel).filter(Vessel.vessel_code == vessel_code.upper(), _owner_filter(owner_id)).first()

def create_vessel(db: Session, vessel_in: VesselCreate, owner_id: Optional[str] = None) -> Vessel:
    # Business Rule 1: Every vessel must have a unique Vessel ID / Code
    existing = get_vessel_by_code(db, vessel_in.vessel_code, owner_id=owner_id)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Business Rule 1 Violation: Vessel Code '{vessel_in.vessel_code}' already exists.",
        )

    vessel = Vessel(
        owner_id=owner_id,
        vessel_code=vessel_in.vessel_code.upper().strip(),
        vessel_name=vessel_in.vessel_name.strip(),
        status=vessel_in.status.upper() if vessel_in.status else "SCHEDULED",
        berth_number=vessel_in.berth_number,
        eta=vessel_in.eta or (datetime.now(timezone.utc) + timedelta(days=1)),
        etd=vessel_in.etd or (datetime.now(timezone.utc) + timedelta(days=3)),
    )
    db.add(vessel)
    db.commit()
    db.refresh(vessel)
    vessel.container_count = 0
    return vessel

def update_vessel(db: Session, vessel_id: str, vessel_update: VesselUpdate, owner_id: Optional[str] = None) -> Vessel:
    vessel = get_vessel_by_id(db, vessel_id, owner_id=owner_id)
    if not vessel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vessel not found")

    update_data = vessel_update.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        if val is not None:
            if field == "status":
                val = val.upper()
            setattr(vessel, field, val)

    vessel.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(vessel)
    vessel.container_count = db.query(Container).filter(Container.vessel_id == vessel.id).count()
    return vessel

def delete_vessel(db: Session, vessel_id: str, owner_id: Optional[str] = None) -> dict:
    """
    Business Rule 7: Deleted vessel records should NOT remove associated container records.
    We dissociate containers by setting their vessel_id to None before deleting the vessel.
    """
    vessel = get_vessel_by_id(db, vessel_id, owner_id=owner_id)
    if not vessel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vessel not found")

    # Explicitly set containers.vessel_id to NULL to ensure Rule 7 compliance
    db.query(Container).filter(Container.vessel_id == vessel_id).update({"vessel_id": None})
    db.delete(vessel)
    db.commit()

    return {"message": f"Vessel '{vessel.vessel_name}' deleted. Associated containers were safely retained (BRD Rule 7)."}
