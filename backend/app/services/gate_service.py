from typing import List, Optional
from datetime import datetime, timezone
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status

from app.models.gate import Truck, GateTransaction
from app.models.container import Container, ContainerStatusHistory
from app.models.yard import ContainerAllocation
from app.models.user import User
from app.schemas.gate import GateInRequest, GateOutRequest, PickupValidationResponse
from app.services.yard_service import release_container_slot, get_active_allocation_by_container

def _truck_owner_filter(owner_id: Optional[str]):
    return Truck.owner_id.is_(None) if owner_id is None else Truck.owner_id == owner_id


def _cont_owner_filter(owner_id: Optional[str]):
    return Container.owner_id.is_(None) if owner_id is None else Container.owner_id == owner_id


def get_or_create_truck(db: Session, truck_number: str, driver_name: str, company_name: Optional[str] = None, owner_id: Optional[str] = None) -> Truck:
    clean_number = truck_number.upper().strip()
    truck = db.query(Truck).filter(Truck.truck_number == clean_number, _truck_owner_filter(owner_id)).first()
    if not truck:
        truck = Truck(
            owner_id=owner_id,
            truck_number=clean_number,
            driver_name=driver_name.strip(),
            company_name=company_name.strip() if company_name else None,
        )
        db.add(truck)
        db.commit()
        db.refresh(truck)
    else:
        # Update driver name if provided
        if driver_name:
            truck.driver_name = driver_name.strip()
            if company_name:
                truck.company_name = company_name.strip()
            db.commit()
    return truck

def process_gate_in(db: Session, req: GateInRequest, user_id: Optional[str] = None, owner_id: Optional[str] = None) -> GateTransaction:
    """
    Records authorized truck entry into port premises (BRD 5.5).
    """
    truck = get_or_create_truck(db, req.truck_number, req.driver_name, req.company_name, owner_id=owner_id)

    # Check if this truck already has an open gate-in record
    existing_open = (
        db.query(GateTransaction)
        .filter(
            GateTransaction.truck_id == truck.id,
            GateTransaction.gate_out_at.is_(None)
        )
        .first()
    )
    if existing_open:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Truck '{truck.truck_number}' is already registered inside port terminal (Gate-In at {existing_open.gate_in_at.strftime('%H:%M:%S')}). Complete gate-out first.",
        )

    # Optional container assignment at Gate-In
    container_id = None
    if req.container_number:
        clean_cont = req.container_number.upper().strip()
        cont = db.query(Container).filter(Container.container_number == clean_cont, _cont_owner_filter(owner_id)).first()
        if not cont:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Container '{clean_cont}' not found.")
        container_id = cont.id

    now = datetime.now(timezone.utc)
    transaction = GateTransaction(
        truck_id=truck.id,
        container_id=container_id,
        processed_by=user_id,
        gate_in_at=now,
        gate_out_at=None,
        notes=req.notes,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction

def validate_pickup_eligibility(db: Session, container_number: str, owner_id: Optional[str] = None) -> PickupValidationResponse:
    """
    Enforces Business Rule 5 & 6:
    - Rule 5: A container cannot be released without gate approval.
    - Rule 6: Gate-out is allowed ONLY for containers marked "Ready for Pickup".
    """
    clean_num = container_number.upper().strip()
    container = db.query(Container).filter(Container.container_number == clean_num, _cont_owner_filter(owner_id)).first()
    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Container '{clean_num}' not found.")

    # Find yard location if any
    alloc = get_active_allocation_by_container(db, container.id)
    slot_code = alloc.yard_slot.slot_code if alloc and alloc.yard_slot else "Unallocated / Berths"

    if container.status == "READY_FOR_PICKUP":
        return PickupValidationResponse(
            is_eligible=True,
            container_number=container.container_number,
            current_status=container.status,
            validation_code="RELEASE_APPROVED",
            message="Cargo customs clearance validated. Container is cleared for Gate-Out dispatch.",
            cargo_description=container.cargo_description,
            yard_location=slot_code,
        )
    else:
        return PickupValidationResponse(
            is_eligible=False,
            container_number=container.container_number,
            current_status=container.status,
            validation_code="RELEASE_BLOCKED",
            message=f"Business Rule 6 Violation: Gate-out is allowed only for containers marked 'Ready for Pickup'. Current status is '{container.status}'. Please contact operations officer.",
            cargo_description=container.cargo_description,
            yard_location=slot_code,
        )

def process_gate_out(db: Session, req: GateOutRequest, user_id: Optional[str] = None, owner_id: Optional[str] = None) -> GateTransaction:
    """
    Processes truck exit.
    Enforces:
    - Business Rule 10: A truck cannot perform gate-out without a matching gate-in record.
    - Business Rule 5: A container cannot be released without gate approval.
    - Business Rule 6: Gate-out is allowed only for containers marked 'Ready for Pickup'.
    - Business Rule 9: Container status changes must be recorded with timestamp.
    """
    # 1. Locate open transaction
    query = (
        db.query(GateTransaction)
        .join(GateTransaction.truck)
        .options(
            joinedload(GateTransaction.truck),
            joinedload(GateTransaction.container)
        )
        .filter(GateTransaction.gate_out_at.is_(None), _truck_owner_filter(owner_id))
    )

    if req.transaction_id:
        query = query.filter(GateTransaction.id == req.transaction_id)
    elif req.truck_number:
        clean_trk = req.truck_number.upper().strip()
        truck = db.query(Truck).filter(Truck.truck_number == clean_trk, _truck_owner_filter(owner_id)).first()
        if not truck:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Business Rule 10 Violation: No registration found for truck '{clean_trk}'. A truck cannot perform gate-out without a matching gate-in record.",
            )
        query = query.filter(GateTransaction.truck_id == truck.id)
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Provide transaction_id or truck_number")

    transaction = query.first()

    # Business Rule 10 check
    if not transaction:
        identifier = req.transaction_id or req.truck_number
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Business Rule 10 Violation: No active open Gate-In record found for '{identifier}'. A truck cannot perform gate-out without an existing gate-in entry.",
        )

    # 2. Check container release clearance (Rule 5 & 6)
    container_to_release = None
    if req.container_number:
        clean_c_num = req.container_number.upper().strip()
        container_to_release = db.query(Container).filter(Container.container_number == clean_c_num, _cont_owner_filter(owner_id)).first()
        if not container_to_release:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Container '{clean_c_num}' not found.")
        transaction.container_id = container_to_release.id
    elif transaction.container_id:
        container_to_release = transaction.container
    
    if container_to_release:
        # Rule 6 Verification
        if container_to_release.status != "READY_FOR_PICKUP":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Business Rule 6 Violation: Gate-out is rejected. Container '{container_to_release.container_number}' has status '{container_to_release.status}' (must be 'Ready for Pickup').",
            )

        now = datetime.now(timezone.utc)
        prev_status = container_to_release.status
        container_to_release.status = "DEPARTED"
        container_to_release.updated_at = now

        # Deallocate container's yard slot and ensure slot is active & vacant
        released_slot_code = release_container_slot(db, container_to_release.id, commit=False)
        slot_note = f" (released yard slot {released_slot_code})" if released_slot_code else ""

        # Rule 9 History Log
        db.add(ContainerStatusHistory(
            container_id=container_to_release.id,
            changed_by=user_id,
            previous_status=prev_status,
            new_status="DEPARTED",
            changed_at=now,
            notes=f"Released through truck gate-out on vehicle {transaction.truck.truck_number}{slot_note}",
        ))

    # 3. Complete gate transaction
    now = datetime.now(timezone.utc)
    transaction.gate_out_at = now
    if req.notes:
        transaction.notes = req.notes

    db.commit()
    db.refresh(transaction)
    return transaction

def list_gate_transactions(db: Session, active_only: bool = False, limit: int = 50, owner_id: Optional[str] = None) -> List[dict]:
    query = (
        db.query(GateTransaction)
        .join(GateTransaction.truck)
        .options(
            joinedload(GateTransaction.truck),
            joinedload(GateTransaction.container),
            joinedload(GateTransaction.operator),
        )
        .filter(_truck_owner_filter(owner_id))
    )
    if active_only:
        query = query.filter(GateTransaction.gate_out_at.is_(None))

    transactions = query.order_by(GateTransaction.gate_in_at.desc()).limit(limit).all()

    result = []
    for t in transactions:
        dwell_min = None
        if t.gate_out_at and t.gate_in_at:
            dwell_min = int((t.gate_out_at - t.gate_in_at).total_seconds() / 60)
        elif t.gate_in_at:
            dwell_min = int((datetime.now(timezone.utc) - t.gate_in_at.replace(tzinfo=timezone.utc)).total_seconds() / 60)

        result.append({
            "id": t.id,
            "truck_id": t.truck_id,
            "truck_number": t.truck.truck_number if t.truck else "UNKNOWN",
            "driver_name": t.truck.driver_name if t.truck else "UNKNOWN",
            "container_id": t.container_id,
            "container_number": t.container.container_number if t.container else "Bobtail / Empty Entry",
            "operator_name": t.operator.full_name if t.operator else "Gate Automation",
            "gate_in_at": t.gate_in_at,
            "gate_out_at": t.gate_out_at,
            "is_completed": t.gate_out_at is not None,
            "dwell_minutes": dwell_min,
            "notes": t.notes,
        })
    return result

def seed_default_trucks_and_gate_data(db: Session):
    """
    Seeds realistic trucks and active inside-terminal transactions for demo.
    """
    gate_user = db.query(User).filter(User.email == "gate@smartport.com").first()
    user_id = gate_user.id if gate_user else None

    # 1. Trucks
    trucks_seed = [
        {"num": "TRK-9821-NJ", "driver": "Michael Torres", "co": "East Coast Intermodal"},
        {"num": "TRK-4412-PA", "driver": "Robert Sterling", "co": "Keystone Freight Lines"},
        {"num": "TRK-7719-NY", "driver": "Ahmed Al-Mansoor", "co": "Empire Drayage Corp"},
        {"num": "TRK-1205-MD", "driver": "Dmitri Volkov", "co": "Mid-Atlantic Hauling"},
    ]

    for ts in trucks_seed:
        get_or_create_truck(db, ts["num"], ts["driver"], ts["co"])

    # 2. Open active transaction for demonstration
    t1 = db.query(Truck).filter(Truck.truck_number == "TRK-9821-NJ").first()
    c_ready = db.query(Container).filter(Container.status == "READY_FOR_PICKUP").first()

    if t1 and not db.query(GateTransaction).filter(GateTransaction.truck_id == t1.id).first():
        now = datetime.now(timezone.utc)
        db.add(GateTransaction(
            truck_id=t1.id,
            container_id=c_ready.id if c_ready else None,
            processed_by=user_id,
            gate_in_at=now,
            gate_out_at=None,
            notes="Authorized driver entered for scheduled pickup",
        ))
        db.commit()
