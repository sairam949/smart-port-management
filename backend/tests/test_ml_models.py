import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.container import Container
from app.models.yard import YardSlot, ContainerAllocation
from app.ml.slot_recommender import recommend_optimal_slots
from app.ml.dwell_predictor import predict_dwell_and_turnaround

@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()

    # Create slots across Zone A (Dry), Zone B (Reefer), Zone C (Hazmat)
    s_dry = YardSlot(slot_code="A-R01-S01", yard_zone="Zone A (Dry Cargo)", is_active=True)
    s_reefer = YardSlot(slot_code="B-R01-S01", yard_zone="Zone B (Reefer Cold-chain)", is_active=True)
    s_hazmat = YardSlot(slot_code="C-R01-S01", yard_zone="Zone C (Hazmat / Special)", is_active=True)
    session.add_all([s_dry, s_reefer, s_hazmat])

    # Create test containers
    c_reefer = Container(container_number="REEF-TEST-01", container_type="REEFER", weight_tons=22.0, status="DISCHARGED")
    c_hazmat = Container(container_number="HAZ-TEST-02", container_type="HAZMAT", weight_tons=18.0, status="DISCHARGED")
    session.add_all([c_reefer, c_hazmat])
    session.commit()

    yield session
    session.close()

def test_ml_recommender_favors_reefer_zone_for_reefer_cargo(db_session):
    """Smart Recommender scores Zone B highest for REEFER container"""
    c = db_session.query(Container).filter(Container.container_number == "REEF-TEST-01").first()
    recs = recommend_optimal_slots(db_session, container_id=c.id, top_k=3)
    
    assert len(recs) > 0
    top_choice = recs[0]
    assert "Zone B" in top_choice["yard_zone"]
    assert top_choice["confidence_score"] >= 80

def test_ml_recommender_favors_hazmat_zone_for_hazmat_cargo(db_session):
    """Smart Recommender scores Zone C highest for HAZMAT container"""
    c = db_session.query(Container).filter(Container.container_number == "HAZ-TEST-02").first()
    recs = recommend_optimal_slots(db_session, container_id=c.id, top_k=3)

    assert len(recs) > 0
    top_choice = recs[0]
    assert "Zone C" in top_choice["yard_zone"]
    assert top_choice["confidence_score"] >= 80

def test_dwell_and_turnaround_prediction(db_session):
    """Turnaround model calculates valid minutes and hours"""
    result = predict_dwell_and_turnaround(db_session, container_type="40FT_DRY", weight_tons=19.5)
    
    assert "predicted_gate_turnaround_mins" in result
    assert result["predicted_gate_turnaround_mins"] >= 15
    assert "predicted_yard_dwell_hours" in result
    assert result["terminal_congestion_level"] in ["LOW", "MODERATE", "HIGH"]
