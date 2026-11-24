import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.container import Container
from app.models.vessel import Vessel
from app.models.yard import YardSlot, ContainerAllocation
from app.models.gate import Truck, GateTransaction
from app.services.analytics_service import get_dashboard_analytics

@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()

    # Seed 1 vessel
    v = Vessel(vessel_code="V-ANALYSIS-01", vessel_name="Analytics Pioneer", status="BERTHED")
    session.add(v)
    session.flush()

    # Seed containers
    c1 = Container(container_number="MSCU-TEST-P1", vessel_id=v.id, status="READY_FOR_PICKUP")
    c2 = Container(container_number="MSCU-TEST-P2", vessel_id=v.id, status="IN_YARD")
    session.add_all([c1, c2])

    # Seed yard slot
    slot = YardSlot(slot_code="A-R01-S01", yard_zone="Zone A", is_active=True)
    session.add(slot)
    session.flush()

    session.add(ContainerAllocation(container_id=c2.id, yard_slot_id=slot.id))
    session.commit()

    yield session
    session.close()

def test_analytics_dashboard_metrics(db_session):
    """Analytics dashboard returns populated metrics and pending pickup list"""
    res = get_dashboard_analytics(db_session)
    
    assert res.kpis.active_vessels == 1
    assert res.kpis.total_containers == 2
    assert res.kpis.ready_for_pickup == 1
    assert len(res.pending_pickups) == 1
    assert res.pending_pickups[0].container_number == "MSCU-TEST-P1"
    assert len(res.container_status_breakdown) > 0
    assert len(res.vessel_status_breakdown) > 0
