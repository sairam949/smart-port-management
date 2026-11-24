from datetime import datetime
from typing import List, Dict, Optional
from pydantic import BaseModel, ConfigDict

class StatusCount(BaseModel):
    status: str
    count: int
    percentage: float

class ZoneMetric(BaseModel):
    zone: str
    total: int
    occupied: int
    vacant: int
    rate: float

class PendingPickupItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    container_id: str
    container_number: str
    container_type: str
    weight_tons: float
    vessel_name: Optional[str] = None
    yard_location: Optional[str] = None
    cargo_description: Optional[str] = None

class DashboardKPIs(BaseModel):
    active_vessels: int
    total_containers: int
    containers_in_yard: int
    ready_for_pickup: int
    yard_occupancy_rate: float
    trucks_inside_terminal: int
    completed_gate_outs: int
    avg_dwell_minutes: int

class AnalyticsDashboardResponse(BaseModel):
    timestamp: str
    kpis: DashboardKPIs
    container_status_breakdown: List[StatusCount]
    vessel_status_breakdown: List[StatusCount]
    yard_zones: List[ZoneMetric]
    pending_pickups: List[PendingPickupItem]
