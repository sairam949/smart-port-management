import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.core.database import Base

class Truck(Base):
    """
    TRUCKS table matching ERD.
    """
    __tablename__ = "trucks"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    truck_number = Column(String(50), nullable=False, index=True) # License plate
    driver_name = Column(String(100), nullable=False)
    company_name = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    gate_transactions = relationship("GateTransaction", back_populates="truck")


class GateTransaction(Base):
    """
    GATE_TRANSACTIONS table matching ERD.
    Business Rule 5: A container cannot be released without gate approval.
    Business Rule 6: Gate-out is allowed only for containers marked "Ready for Pickup".
    Business Rule 10: A truck cannot perform gate-out without a matching gate-in record.
    """
    __tablename__ = "gate_transactions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    truck_id = Column(String(36), ForeignKey("trucks.id", ondelete="RESTRICT"), nullable=False, index=True)
    container_id = Column(String(36), ForeignKey("containers.id", ondelete="RESTRICT"), nullable=True, index=True)
    processed_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    gate_in_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    # When gate_out_at is NULL, truck is currently inside port terminal
    gate_out_at = Column(DateTime, nullable=True, index=True)
    notes = Column(String(255), nullable=True)

    # Relationships
    truck = relationship("Truck", back_populates="gate_transactions")
    container = relationship("Container", back_populates="gate_transactions")
    operator = relationship("User")
