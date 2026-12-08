import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship

from app.core.database import Base

class Container(Base):
    """
    CONTAINERS table matching ERD.
    Business Rule 2: Every container must have a unique Container Number.
    Business Rule 7: Deleted vessel records should not remove associated container records.
    """
    __tablename__ = "containers"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    container_number = Column(String(50), nullable=False, index=True)
    # Foreign key to vessel. On delete vessel, preserve container by setting vessel_id to NULL (Rule 7)
    vessel_id = Column(String(36), ForeignKey("vessels.id", ondelete="SET NULL"), nullable=True, index=True)
    # Operational Status: INBOUND, DISCHARGED, IN_YARD, READY_FOR_PICKUP, DEPARTED
    status = Column(String(50), default="INBOUND", nullable=False, index=True)
    container_type = Column(String(50), default="40FT_DRY", nullable=False)
    weight_tons = Column(Float, default=18.5, nullable=False)
    cargo_description = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    vessel = relationship("Vessel", back_populates="containers")
    status_history = relationship("ContainerStatusHistory", back_populates="container", cascade="all, delete-orphan", order_by="desc(ContainerStatusHistory.changed_at)")
    allocations = relationship("ContainerAllocation", back_populates="container", cascade="all, delete-orphan")
    gate_transactions = relationship("GateTransaction", back_populates="container")


class ContainerStatusHistory(Base):
    """
    CONTAINER_STATUS_HISTORY table matching ERD.
    Business Rule 9: Container status changes must be recorded with timestamp and user.
    """
    __tablename__ = "container_status_history"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    container_id = Column(String(36), ForeignKey("containers.id", ondelete="CASCADE"), nullable=False, index=True)
    changed_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    previous_status = Column(String(50), nullable=True)
    new_status = Column(String(50), nullable=False)
    changed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    notes = Column(Text, nullable=True)

    # Relationships
    container = relationship("Container", back_populates="status_history")
    user = relationship("User")
