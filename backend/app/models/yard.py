import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.core.database import Base

class YardSlot(Base):
    """
    YARD_SLOTS table matching ERD.
    Business Rule 3: A yard slot can hold only one container at a time.
    """
    __tablename__ = "yard_slots"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    slot_code = Column(String(50), nullable=False, index=True) # e.g. "ZONE-A-R01-T01"
    yard_zone = Column(String(60), nullable=False, index=True) # e.g. "Zone A (Dry Cargo)"
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # Relationships
    allocations = relationship("ContainerAllocation", back_populates="yard_slot", cascade="all, delete-orphan")


class ContainerAllocation(Base):
    """
    CONTAINER_ALLOCATIONS table matching ERD.
    Business Rule 4: Containers can be assigned only to available yard slots.
    Business Rule 11: Containers cannot be assigned to multiple yard slots simultaneously.
    """
    __tablename__ = "container_allocations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    container_id = Column(String(36), ForeignKey("containers.id", ondelete="CASCADE"), nullable=False, index=True)
    yard_slot_id = Column(String(36), ForeignKey("yard_slots.id", ondelete="CASCADE"), nullable=False, index=True)
    allocated_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    allocated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    # When released_at is NULL, the container currently occupies this slot!
    released_at = Column(DateTime, nullable=True, index=True)

    # Relationships
    container = relationship("Container", back_populates="allocations")
    yard_slot = relationship("YardSlot", back_populates="allocations")
    allocator = relationship("User")
