from typing import List, Optional
from datetime import datetime, timezone
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status

from app.models.yard import YardSlot, ContainerAllocation
from app.models.container import Container, ContainerStatusHistory
from app.models.user import User
from app.schemas.yard import YardSlotCreate, YardSummary, ZoneOccupancyMetric

def get_active_allocation_by_slot(db: Session, slot_id: str) -> Optional[ContainerAllocation]:
    """
    Checks if a slot is currently occupied (released_at IS NULL).
    """
    return (
        db.query(ContainerAllocation)
        .options(joinedload(ContainerAllocation.container))
        .filter(
            ContainerAllocation.yard_slot_id == slot_id,
            ContainerAllocation.released_at.is_(None)
        )
        .first()
    )

def get_active_allocation_by_container(db: Session, container_id: str) -> Optional[ContainerAllocation]:
    """
    Checks if a container currently occupies any slot (released_at IS NULL).
    """
    return (
        db.query(ContainerAllocation)
        .options(joinedload(ContainerAllocation.yard_slot))
        .filter(
            ContainerAllocation.container_id == container_id,
            ContainerAllocation.released_at.is_(None)
        )
        .first()
    )

def _yard_owner_filter(owner_id: Optional[str]):
    return YardSlot.owner_id.is_(None) if owner_id is None else YardSlot.owner_id == owner_id


def list_yard_slots(db: Session, zone: Optional[str] = None, owner_id: Optional[str] = None) -> List[dict]:
    query = db.query(YardSlot).filter(_yard_owner_filter(owner_id))
    if zone:
        query = query.filter(YardSlot.yard_zone == zone)
    slots = query.order_by(YardSlot.slot_code.asc()).all()

    result = []
    for s in slots:
        active_alloc = get_active_allocation_by_slot(db, s.id)
        slot_data = {
            "id": s.id,
            "slot_code": s.slot_code,
            "yard_zone": s.yard_zone,
            "is_active": s.is_active,
            "created_at": s.created_at,
            "is_occupied": active_alloc is not None,
            "allocated_at": active_alloc.allocated_at if active_alloc else None,
            "current_container": {
                "id": active_alloc.container.id,
                "container_number": active_alloc.container.container_number,
                "container_type": active_alloc.container.container_type,
                "weight_tons": active_alloc.container.weight_tons,
                "status": active_alloc.container.status,
            } if active_alloc and active_alloc.container else None
        }
        result.append(slot_data)
    return result

def create_yard_slot(db: Session, slot_in: YardSlotCreate, owner_id: Optional[str] = None) -> YardSlot:
    existing = db.query(YardSlot).filter(YardSlot.slot_code == slot_in.slot_code.upper(), _yard_owner_filter(owner_id)).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Yard Slot with code '{slot_in.slot_code}' already exists.",
        )

    slot = YardSlot(
        owner_id=owner_id,
        slot_code=slot_in.slot_code.upper().strip(),
        yard_zone=slot_in.yard_zone.strip(),
        is_active=slot_in.is_active,
    )
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return slot


def create_yard_zone_bulk(
    db: Session,
    yard_zone: str,
    prefix: str,
    rows: int,
    slots_per_row: int,
    owner_id: Optional[str] = None,
) -> int:
    created = 0
    for r in range(1, rows + 1):
        for s in range(1, slots_per_row + 1):
            slot_code = f"{prefix.upper()}-R{r:02d}-S{s:02d}"
            existing = (
                db.query(YardSlot)
                .filter(YardSlot.slot_code == slot_code, _yard_owner_filter(owner_id))
                .first()
            )
            if not existing:
                db.add(
                    YardSlot(
                        owner_id=owner_id,
                        slot_code=slot_code,
                        yard_zone=yard_zone.strip(),
                        is_active=True,
                    )
                )
                created += 1
    if created == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"All slots for prefix '{prefix.upper()}' already exist in this yard.",
        )
    db.commit()
    return created


def seed_yard_slots_for_workspace(db: Session, owner_id: Optional[str] = None) -> int:
    """
    Provisions the standard 28 fixed physical yard slots (Zone A, B, C) for a port workspace.
    """
    zones_config = [
        {"zone": "Zone A (Dry Cargo)", "prefix": "A", "rows": 3, "slots": 4},
        {"zone": "Zone B (Reefer Cold-chain)", "prefix": "B", "rows": 2, "slots": 4},
        {"zone": "Zone C (Hazmat / Special)", "prefix": "C", "rows": 2, "slots": 4},
    ]
    created = 0
    for zc in zones_config:
        for r in range(1, zc["rows"] + 1):
            for s in range(1, zc["slots"] + 1):
                slot_code = f"{zc['prefix']}-R{r:02d}-S{s:02d}"
                existing = (
                    db.query(YardSlot)
                    .filter(YardSlot.slot_code == slot_code, _yard_owner_filter(owner_id))
                    .first()
                )
                if not existing:
                    db.add(
                        YardSlot(
                            owner_id=owner_id,
                            slot_code=slot_code,
                            yard_zone=zc["zone"],
                            is_active=True,
                        )
                    )
                    created += 1
    if created:
        db.commit()
    return created


def toggle_yard_slot_active(
    db: Session,
    slot_id: str,
    is_active: bool,
    owner_id: Optional[str] = None,
) -> dict:
    slot = db.query(YardSlot).filter(YardSlot.id == slot_id, _yard_owner_filter(owner_id)).first()
    if not slot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Yard Slot not found")

    active_alloc = get_active_allocation_by_slot(db, slot.id)
    if not is_active and active_alloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot mark slot '{slot.slot_code}' under maintenance while occupied by '{active_alloc.container.container_number}'.",
        )

    slot.is_active = is_active
    db.commit()
    db.refresh(slot)
    return {
        "id": slot.id,
        "slot_code": slot.slot_code,
        "yard_zone": slot.yard_zone,
        "is_active": slot.is_active,
        "created_at": slot.created_at,
        "is_occupied": active_alloc is not None,
        "allocated_at": active_alloc.allocated_at if active_alloc else None,
        "current_container": {
            "id": active_alloc.container.id,
            "container_number": active_alloc.container.container_number,
            "container_type": active_alloc.container.container_type,
            "weight_tons": active_alloc.container.weight_tons,
            "status": active_alloc.container.status,
        } if active_alloc and active_alloc.container else None,
    }

def allocate_container_to_slot(
    db: Session, 
    container_id: str, 
    yard_slot_id: str, 
    user_id: Optional[str] = None
) -> ContainerAllocation:
    """
    Enforces Core Yard Business Rules:
    - Rule 3: A yard slot can hold only one container at a time.
    - Rule 4: Containers can be assigned only to available yard slots.
    - Rule 11: Containers cannot be assigned to multiple yard slots simultaneously.
    - Rule 9: Container status changes must be recorded with timestamp.
    """
    # 1. Verify container exists
    container = db.query(Container).filter(Container.id == container_id).first()
    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Container not found")

    # 2. Verify target slot exists and is active
    slot = db.query(YardSlot).filter(YardSlot.id == yard_slot_id).first()
    if not slot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Yard Slot not found")
    if not slot.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot allocate to an inactive yard slot")

    # 3. Rule 3 & 4 Check: Is slot already occupied?
    active_slot_alloc = get_active_allocation_by_slot(db, yard_slot_id)
    if active_slot_alloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Business Rule 3 & 4 Violation: Slot '{slot.slot_code}' is already occupied by container '{active_slot_alloc.container.container_number}'.",
        )

    # 4. Rule 11 Check: Is container already assigned to another slot?
    active_container_alloc = get_active_allocation_by_container(db, container_id)
    if active_container_alloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Business Rule 11 Violation: Container '{container.container_number}' is already allocated to slot '{active_container_alloc.yard_slot.slot_code}'. Use relocation to transfer slots.",
        )

    # 5. Require DISCHARGED status before assigning a yard slot
    if container.status != "DISCHARGED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Container '{container.container_number}' must be in DISCHARGED status before assigning a yard slot (current status: {container.status}).",
        )

    # 6. Create Allocation
    now = datetime.now(timezone.utc)
    allocation = ContainerAllocation(
        container_id=container_id,
        yard_slot_id=yard_slot_id,
        allocated_by=user_id,
        allocated_at=now,
        released_at=None,
    )
    db.add(allocation)

    # 7. Update container status from DISCHARGED to IN_YARD
    prev = container.status
    container.status = "IN_YARD"
    container.updated_at = now
    # Rule 9 History Log
    db.add(ContainerStatusHistory(
        container_id=container.id,
        changed_by=user_id,
        previous_status=prev,
        new_status="IN_YARD",
        changed_at=now,
        notes=f"Allocated to yard slot {slot.slot_code}",
    ))

    db.commit()
    db.refresh(allocation)
    return allocation

def relocate_container(
    db: Session, 
    container_id: str, 
    target_slot_id: str, 
    user_id: Optional[str] = None,
    notes: Optional[str] = None
) -> ContainerAllocation:
    """
    Transfers a container from its current slot to a new slot within a single atomic transaction.
    """
    container = db.query(Container).filter(Container.id == container_id).first()
    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Container not found")

    target_slot = db.query(YardSlot).filter(YardSlot.id == target_slot_id).first()
    if not target_slot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target yard slot not found")

    if not target_slot.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Target slot is inactive")

    # Target slot must be vacant
    active_target_alloc = get_active_allocation_by_slot(db, target_slot_id)
    if active_target_alloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Business Rule 3 & 4 Violation: Target slot '{target_slot.slot_code}' is already occupied.",
        )

    # Find current allocation
    current_alloc = get_active_allocation_by_container(db, container_id)
    if not current_alloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Container '{container.container_number}' has no active slot allocation to relocate. Use allocate first.",
        )

    if current_alloc.yard_slot_id == target_slot_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Container is already stationed in the requested target slot.",
        )

    now = datetime.now(timezone.utc)
    old_slot_code = current_alloc.yard_slot.slot_code

    # 1. Release previous slot
    current_alloc.released_at = now

    # 2. Book new slot
    new_alloc = ContainerAllocation(
        container_id=container_id,
        yard_slot_id=target_slot_id,
        allocated_by=user_id,
        allocated_at=now,
        released_at=None,
    )
    db.add(new_alloc)

    # 3. Rule 9 Audit Log for Relocation
    db.add(ContainerStatusHistory(
        container_id=container.id,
        changed_by=user_id,
        previous_status=container.status,
        new_status=container.status,
        changed_at=now,
        notes=f"Relocated from slot {old_slot_code} to {target_slot.slot_code}. Reason: {notes or 'Yard restacking'}",
    ))

    db.commit()
    db.refresh(new_alloc)
    return new_alloc

def release_container_slot(db: Session, container_id: str, commit: bool = True) -> Optional[str]:
    """
    Frees active yard slot(s) for a container (called during Gate-Out or vessel loading)
    and ensures the freed yard slot is marked active and available.
    Returns the released slot_code if an allocation was released.
    """
    active_allocs = (
        db.query(ContainerAllocation)
        .options(joinedload(ContainerAllocation.yard_slot))
        .filter(
            ContainerAllocation.container_id == container_id,
            ContainerAllocation.released_at.is_(None),
        )
        .all()
    )
    if not active_allocs:
        return None

    now = datetime.now(timezone.utc)
    released_codes = []
    for alloc in active_allocs:
        alloc.released_at = now
        if alloc.yard_slot:
            alloc.yard_slot.is_active = True
            released_codes.append(alloc.yard_slot.slot_code)
    if commit:
        db.commit()
    return ", ".join(released_codes) if released_codes else "released"

def get_yard_summary(db: Session, owner_id: Optional[str] = None) -> YardSummary:
    slots = db.query(YardSlot).filter(YardSlot.is_active.is_(True), _yard_owner_filter(owner_id)).all()
    total_slots = len(slots)
    slot_ids = {s.id for s in slots}
    
    # Active allocations scoped to this workspace's slots
    active_allocs = (
        db.query(ContainerAllocation)
        .filter(
            ContainerAllocation.released_at.is_(None),
            ContainerAllocation.yard_slot_id.in_(slot_ids) if slot_ids else False,
        )
        .all()
    )
    occupied_slot_ids = {a.yard_slot_id for a in active_allocs}

    total_occupied = len(occupied_slot_ids)
    total_vacant = max(0, total_slots - total_occupied)
    overall_rate = round((total_occupied / total_slots * 100), 1) if total_slots > 0 else 0.0

    # Group by zone
    zone_map = {}
    for s in slots:
        if s.yard_zone not in zone_map:
            zone_map[s.yard_zone] = {"total": 0, "occupied": 0}
        zone_map[s.yard_zone]["total"] += 1
        if s.id in occupied_slot_ids:
            zone_map[s.yard_zone]["occupied"] += 1

    zone_metrics = []
    for z_name, counts in zone_map.items():
        tot = counts["total"]
        occ = counts["occupied"]
        vac = tot - occ
        rate = round((occ / tot * 100), 1) if tot > 0 else 0.0
        zone_metrics.append(ZoneOccupancyMetric(
            yard_zone=z_name,
            total_slots=tot,
            occupied_slots=occ,
            vacant_slots=vac,
            occupancy_rate=rate,
        ))

    return YardSummary(
        total_slots=total_slots,
        total_occupied=total_occupied,
        total_vacant=total_vacant,
        overall_occupancy_rate=overall_rate,
        zones=sorted(zone_metrics, key=lambda x: x.yard_zone),
    )

def seed_default_yard_slots(db: Session):
    """
    Seeds realistic 2D slot coordinates across Zone A (Dry), Zone B (Reefer), Zone C (Hazmat).
    """
    zones_config = [
        {"zone": "Zone A (Dry Cargo)", "prefix": "A", "rows": 3, "slots": 4},
        {"zone": "Zone B (Reefer Cold-chain)", "prefix": "B", "rows": 2, "slots": 4},
        {"zone": "Zone C (Hazmat / Special)", "prefix": "C", "rows": 2, "slots": 4},
    ]

    for zc in zones_config:
        for r in range(1, zc["rows"] + 1):
            for s in range(1, zc["slots"] + 1):
                slot_code = f"{zc['prefix']}-R{r:02d}-S{s:02d}"
                existing = db.query(YardSlot).filter(YardSlot.slot_code == slot_code).first()
                if not existing:
                    slot = YardSlot(
                        slot_code=slot_code,
                        yard_zone=zc["zone"],
                        is_active=True,
                    )
                    db.add(slot)
    db.commit()

    # Pre-allocate demo container to slot A-R01-S01 and B-R01-S01
    admin = db.query(User).filter(User.email == "admin@smartport.com").first()
    admin_id = admin.id if admin else None

    c1 = db.query(Container).filter(Container.container_number == "MSCU-7419203").first()
    slot_a1 = db.query(YardSlot).filter(YardSlot.slot_code == "A-R01-S01").first()

    if c1 and slot_a1:
        if not get_active_allocation_by_container(db, c1.id):
            allocate_container_to_slot(db, container_id=c1.id, yard_slot_id=slot_a1.id, user_id=admin_id)
