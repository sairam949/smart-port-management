import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.core.database import Base

class Vessel(Base):
    """
    VESSELS table matching ERD.
    Business Rule 1: Every vessel must have a unique Vessel ID / Vessel Code.
    """
    __tablename__ = "vessels"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    vessel_code = Column(String(50), nullable=False, index=True)
    vessel_name = Column(String(100), nullable=False)
    # Status stages: SCHEDULED, ARRIVED, BERTHED, DEPARTED
    status = Column(String(50), default="SCHEDULED", nullable=False, index=True)
    berth_number = Column(String(20), nullable=True)
    eta = Column(DateTime, nullable=True)  # Estimated Time of Arrival
    etd = Column(DateTime, nullable=True)  # Estimated Time of Departure
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    # Business Rule 7: Deleted vessel records should NOT remove associated container records.
    # We use passive_deletes=True and containers.vessel_id is ondelete="SET NULL".
    containers = relationship("Container", back_populates="vessel", passive_deletes=True)
