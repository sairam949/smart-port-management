import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi import HTTPException

from app.core.database import Base
from app.models.container import Container
from app.models.yard import YardSlot, ContainerAllocation
from app.models.user import User
from app.schemas.yard import YardSlotCreate
from app.services.yard_service import (
    create_yard_slot,
    allocate_container_to_slot,
    relocate_container,
    get_active_allocation_by_slot,
    get_active_allocation_by_container
)

@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()

    # Create dummy user
    user = User(full_name="Yard Boss", email="yardboss@smartport.com", password_hash="dummy")
    session.add(user)
    session.commit()
    session.refresh(user)

    # Create two slots
    s1 = YardSlot(slot_code="A-R01-S01", yard_zone="Zone A", is_active=True)
    s2 = YardSlot(slot_code="A-R01-S02", yard_zone="Zone A", is_active=True)
    session.add_all([s1, s2])

    # Create two containers
    c1 = Container(container_number="TEST-CONT-01", status="DISCHARGED")
    c2 = Container(container_number="TEST-CONT-02", status="DISCHARGED")
    session.add_all([c1, c2])

    session.commit()
    yield session
    session.close()

def test_rule_3_and_4_slot_can_hold_only_one_container(db_session):
    """Business Rule 3 & 4: Yard slot can hold max 1 container; must be available"""
    c1 = db_session.query(Container).filter(Container.container_number == "TEST-CONT-01").first()
    c2 = db_session.query(Container).filter(Container.container_number == "TEST-CONT-02").first()
    s1 = db_session.query(YardSlot).filter(YardSlot.slot_code == "A-R01-S01").first()

    # 1. Allocate c1 to s1 -> success
    alloc1 = allocate_container_to_slot(db_session, container_id=c1.id, yard_slot_id=s1.id)
    assert alloc1.id is not None
    assert c1.status == "IN_YARD"

    # 2. Attempt to allocate c2 to s1 -> MUST FAIL with Rule 3 & 4 error
    with pytest.raises(HTTPException) as exc_info:
        allocate_container_to_slot(db_session, container_id=c2.id, yard_slot_id=s1.id)
    assert exc_info.value.status_code == 400
    assert "Business Rule 3 & 4 Violation" in exc_info.value.detail

def test_rule_11_container_cannot_hold_multiple_slots(db_session):
    """Business Rule 11: Container cannot be assigned to multiple slots simultaneously"""
    c1 = db_session.query(Container).filter(Container.container_number == "TEST-CONT-01").first()
    s1 = db_session.query(YardSlot).filter(YardSlot.slot_code == "A-R01-S01").first()
    s2 = db_session.query(YardSlot).filter(YardSlot.slot_code == "A-R01-S02").first()

    # 1. Allocate c1 to s1
    allocate_container_to_slot(db_session, container_id=c1.id, yard_slot_id=s1.id)

    # 2. Attempt to allocate c1 to s2 simultaneously -> MUST FAIL with Rule 11 error
    with pytest.raises(HTTPException) as exc_info:
        allocate_container_to_slot(db_session, container_id=c1.id, yard_slot_id=s2.id)
    assert exc_info.value.status_code == 400
    assert "Business Rule 11 Violation" in exc_info.value.detail

def test_container_relocation_transfer(db_session):
    """Relocation frees prior slot and occupies target slot atomically"""
    c1 = db_session.query(Container).filter(Container.container_number == "TEST-CONT-01").first()
    s1 = db_session.query(YardSlot).filter(YardSlot.slot_code == "A-R01-S01").first()
    s2 = db_session.query(YardSlot).filter(YardSlot.slot_code == "A-R01-S02").first()

    # Initial allocation to s1
    allocate_container_to_slot(db_session, container_id=c1.id, yard_slot_id=s1.id)
    assert get_active_allocation_by_slot(db_session, s1.id) is not None
    assert get_active_allocation_by_slot(db_session, s2.id) is None

    # Relocate to s2
    relocate_container(db_session, container_id=c1.id, target_slot_id=s2.id, notes="Optimizing crane travel")

    # Verify s1 is now free and s2 is occupied
    assert get_active_allocation_by_slot(db_session, s1.id) is None
    new_alloc = get_active_allocation_by_slot(db_session, s2.id)
    assert new_alloc is not None
    assert new_alloc.container_id == c1.id
