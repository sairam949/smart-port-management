from typing import List, Dict, Any
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.analytics import AnalyticsDashboardResponse, PendingPickupItem
from app.services.analytics_service import get_dashboard_analytics
from app.api.deps import require_roles, get_current_user

# Analytics dashboard accessible to Operations Managers, Operations Officers, and Admins
router = APIRouter(
    prefix="/analytics",
    tags=["Dashboard & Operational Reports (BRD 5.6)"],
    dependencies=[Depends(require_roles(["ADMIN", "OPERATIONS_MANAGER", "OPERATIONS_OFFICER", "YARD_OPERATOR", "GATE_OPERATOR"]))],
)

@router.get("/dashboard", response_model=AnalyticsDashboardResponse)
def get_command_center_telemetry(db: Session = Depends(get_db)):
    """
    Consolidated Command Center Telemetry (BRD 5.6):
    - Vessel operational stages summary
    - Container lifecycle volumes
    - Real-time Yard storage utilization and slot availability
    - Pending pickup report
    - Daily truck movement and dwell statistics
    """
    return get_dashboard_analytics(db)

@router.get("/pending-pickups", response_model=List[PendingPickupItem])
def get_pending_pickups_report(db: Session = Depends(get_db)):
    """
    Pending Pickup Report: Identifies all containers cleared and awaiting truck collection.
    """
    data = get_dashboard_analytics(db)
    return data.pending_pickups
