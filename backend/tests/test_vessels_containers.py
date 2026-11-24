import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi import HTTPException

from app.core.database import Base
from app.models.vessel import Vessel
from app.models.container import Container, ContainerStatusHistory
from app.models.user import User
from app.schemas.vessel import VesselCreate
from app.schemas.container import ContainerCreate, ContainerStatusUpdate
from app.services.vessel_service import create_vessel, delete_vessel
from app.services.container_service import create_container, update_container_status, get_container_history

# Setup in-memory SQLite database for rapid isolated test execution
@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()
    
    # Create test user
    user = User(full_name="Captain Test", email="test@smartport.com", password_hash="dummy")
    session.add(user)
    session.commit()
    session.refresh(user)
    
    yield session
    session.close()

def test_rule_1_unique_vessel_code(db_session):
    """Business Rule 1: Every vessel must have a unique Vessel ID"""
    v1 = VesselCreate(vessel_code="V-TEST-001", vessel_name="Alpha Ship")
    create_vessel(db_session, v1)
    
    # Duplicate code should fail
    v2 = VesselCreate(vessel_code="V-TEST-001", vessel_name="Duplicate Ship")
    with pytest.raises(HTTPException) as exc_info:
        create_vessel(db_session, v2)
    assert exc_info.value.status_code == 400
    assert "Business Rule 1 Violation" in exc_info.value.detail

def test_rule_2_unique_container_number(db_session):
    """Business Rule 2: Every container must have a unique Container Number"""
    c1 = ContainerCreate(container_number="MSCU-1111111")
    create_container(db_session, c1)

    c2 = ContainerCreate(container_number="MSCU-1111111")
    with pytest.raises(HTTPException) as exc_info:
        create_container(db_session, c2)
    assert exc_info.value.status_code == 400
    assert "Business Rule 2 Violation" in exc_info.value.detail

def test_rule_7_vessel_delete_preserves_containers(db_session):
    """Business Rule 7: Deleted vessel records should not remove associated container records"""
    v = create_vessel(db_session, VesselCreate(vessel_code="V-DELETE-ME", vessel_name="Old Vessel"))
    c = create_container(db_session, ContainerCreate(container_number="CONT-RETAIN-01", vessel_id=v.id))
    
    assert c.vessel_id == v.id

    # Delete the vessel
    delete_vessel(db_session, v.id)

    # Verify container still exists and vessel_id was set to None (or preserved)
    preserved = db_session.query(Container).filter(Container.container_number == "CONT-RETAIN-01").first()
    assert preserved is not None
    assert preserved.vessel_id is None

def test_rule_9_container_status_history_tracking(db_session):
    """Business Rule 9: Container status changes must be recorded with timestamp"""
    user = db_session.query(User).first()
    c = create_container(db_session, ContainerCreate(container_number="CONT-AUDIT-01", status="INBOUND"), user_id=user.id)

    # Initial history record created
    history = get_container_history(db_session, c.id)
    assert len(history) == 1
    assert history[0]["new_status"] == "INBOUND"

    # Transition to DISCHARGED
    update_container_status(db_session, c.id, ContainerStatusUpdate(new_status="DISCHARGED", notes="Crane discharge complete"), user_id=user.id)
    
    history_after = get_container_history(db_session, c.id)
    assert len(history_after) == 2
    assert history_after[0]["previous_status"] == "INBOUND"
    assert history_after[0]["new_status"] == "DISCHARGED"
    assert history_after[0]["changed_at"] is not None
