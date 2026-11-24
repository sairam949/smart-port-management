import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi import HTTPException

from app.core.database import Base
from app.models.container import Container
from app.models.yard import YardSlot, ContainerAllocation
from app.models.gate import Truck, GateTransaction
from app.models.user import User
from app.schemas.gate import GateInRequest, GateOutRequest
from app.services.gate_service import (
    process_gate_in,
    process_gate_out,
    validate_pickup_eligibility
)
from app.services.yard_service import allocate_container_to_slot

@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()

    # Create dummy user
    user = User(full_name="Gate Officer John", email="gate@smartport.com", password_hash="dummy")
    session.add(user)
    session.commit()
    session.refresh(user)

    # Create yard slot and container
    slot = YardSlot(slot_code="A-R01-S01", yard_zone="Zone A", is_active=True)
    c_ready = Container(container_number="MSCU-READY-01", status="READY_FOR_PICKUP")
    c_blocked = Container(container_number="MSCU-NOTREADY-02", status="IN_YARD")
    session.add_all([slot, c_ready, c_blocked])
    session.commit()

    # Allocate c_ready to slot
    allocate_container_to_slot(session, container_id=c_ready.id, yard_slot_id=slot.id)

    yield session
    session.close()

def test_rule_10_cannot_gate_out_without_matching_gate_in(db_session):
    """Business Rule 10: A truck cannot perform gate-out without a matching gate-in record"""
    out_req = GateOutRequest(truck_number="TRK-GHOST-99")
    with pytest.raises(HTTPException) as exc_info:
        process_gate_out(db_session, out_req)
    assert exc_info.value.status_code == 400
    assert "Business Rule 10 Violation" in exc_info.value.detail

def test_rule_6_cannot_gate_out_unready_container(db_session):
    """Business Rule 6: Gate-out is allowed only for containers marked 'Ready for Pickup'"""
    # 1. Valid Gate-In for Truck
    in_req = GateInRequest(truck_number="TRK-REG-01", driver_name="Driver Dave")
    tx = process_gate_in(db_session, in_req)
    assert tx.gate_out_at is None

    # 2. Attempt Gate-Out with container having status 'IN_YARD' (not READY_FOR_PICKUP)
    out_req = GateOutRequest(
        truck_number="TRK-REG-01",
        container_number="MSCU-NOTREADY-02"
    )
    with pytest.raises(HTTPException) as exc_info:
        process_gate_out(db_session, out_req)
    assert exc_info.value.status_code == 400
    assert "Business Rule 6 Violation" in exc_info.value.detail

def test_successful_gate_out_and_cargo_release(db_session):
    """Successful Gate-In -> Eligibility Check -> Gate-Out -> Cargo marked DEPARTED"""
    # 1. Eligibility Check
    check = validate_pickup_eligibility(db_session, "MSCU-READY-01")
    assert check.is_eligible is True
    assert check.validation_code == "RELEASE_APPROVED"

    # 2. Gate-In
    in_req = GateInRequest(
        truck_number="TRK-VALID-02", 
        driver_name="Michael Torres", 
        container_number="MSCU-READY-01"
    )
    tx = process_gate_in(db_session, in_req)
    assert tx.id is not None

    # 3. Gate-Out
    out_req = GateOutRequest(truck_number="TRK-VALID-02")
    completed_tx = process_gate_out(db_session, out_req)

    assert completed_tx.gate_out_at is not None
    # Verify container marked DEPARTED
    c = db_session.query(Container).filter(Container.container_number == "MSCU-READY-01").first()
    assert c.status == "DEPARTED"

    # Verify yard slot was automatically freed
    alloc = db_session.query(ContainerAllocation).filter(ContainerAllocation.container_id == c.id).first()
    assert alloc.released_at is not None
