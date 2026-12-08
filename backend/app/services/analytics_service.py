from typing import List, Dict, Any
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.vessel import Vessel
from app.models.container import Container
from app.models.yard import YardSlot, ContainerAllocation
from app.models.gate import GateTransaction, Truck
from app.schemas.analytics import (
    DashboardKPIs,
    StatusCount,
    ZoneMetric,
    PendingPickupItem,
    AnalyticsDashboardResponse
)
from app.services.yard_service import get_active_allocation_by_container, get_yard_summary

def get_dashboard_analytics(db: Session, owner_id: str | None = None) -> AnalyticsDashboardResponse:
    now_str = datetime.now(timezone.utc).isoformat()
    v_filter = Vessel.owner_id.is_(None) if owner_id is None else Vessel.owner_id == owner_id
    c_filter = Container.owner_id.is_(None) if owner_id is None else Container.owner_id == owner_id
    t_filter = Truck.owner_id.is_(None) if owner_id is None else Truck.owner_id == owner_id

    # 1. Vessels
    vessels = db.query(Vessel).filter(v_filter).all()
    total_vessels = len(vessels)
    active_vessels = sum(1 for v in vessels if v.status != "DEPARTED")

    vessel_counts: Dict[str, int] = {}
    for v in vessels:
        st = v.status.upper()
        vessel_counts[st] = vessel_counts.get(st, 0) + 1

    vessel_breakdown = [
        StatusCount(
            status=st,
            count=cnt,
            percentage=round(cnt / total_vessels * 100, 1) if total_vessels > 0 else 0.0
        )
        for st, cnt in sorted(vessel_counts.items())
    ]

    # 2. Containers
    containers = db.query(Container).filter(c_filter).all()
    total_containers = len(containers)
    containers_in_yard = sum(1 for c in containers if c.status == "IN_YARD")
    ready_for_pickup = sum(1 for c in containers if c.status == "READY_FOR_PICKUP")

    container_counts: Dict[str, int] = {}
    for c in containers:
        st = c.status.upper()
        container_counts[st] = container_counts.get(st, 0) + 1

    container_breakdown = [
        StatusCount(
            status=st,
            count=cnt,
            percentage=round(cnt / total_containers * 100, 1) if total_containers > 0 else 0.0
        )
        for st, cnt in sorted(container_counts.items())
    ]

    # 3. Yard Density
    yard_summary = get_yard_summary(db, owner_id=owner_id)
    zone_metrics = [
        ZoneMetric(
            zone=z.yard_zone,
            total=z.total_slots,
            occupied=z.occupied_slots,
            vacant=z.vacant_slots,
            rate=z.occupancy_rate,
        )
        for z in yard_summary.zones
    ]

    # 4. Gate Activity & Dwell Times
    gate_txs = db.query(GateTransaction).join(GateTransaction.truck).filter(t_filter).all()
    trucks_inside = sum(1 for t in gate_txs if t.gate_out_at is None)
    completed_outs = sum(1 for t in gate_txs if t.gate_out_at is not None)

    dwell_durations = [
        int((t.gate_out_at - t.gate_in_at).total_seconds() / 60)
        for t in gate_txs
        if t.gate_out_at and t.gate_in_at
    ]
    avg_dwell = int(sum(dwell_durations) / len(dwell_durations)) if dwell_durations else 0

    # 5. Pending Pickups Report (BRD 5.6)
    pickup_containers = (
        db.query(Container)
        .filter(c_filter, Container.status == "READY_FOR_PICKUP")
        .all()
    )
    pending_items = []
    for c in pickup_containers:
        alloc = get_active_allocation_by_container(db, c.id)
        slot_loc = alloc.yard_slot.slot_code if alloc and alloc.yard_slot else "Awaiting Slot"
        pending_items.append(
            PendingPickupItem(
                container_id=c.id,
                container_number=c.container_number,
                container_type=c.container_type,
                weight_tons=c.weight_tons,
                vessel_name=c.vessel.vessel_name if c.vessel else "Shore-side",
                yard_location=slot_loc,
                cargo_description=c.cargo_description,
            )
        )

    kpis = DashboardKPIs(
        active_vessels=active_vessels,
        total_containers=total_containers,
        containers_in_yard=containers_in_yard,
        ready_for_pickup=ready_for_pickup,
        yard_occupancy_rate=yard_summary.overall_occupancy_rate,
        trucks_inside_terminal=trucks_inside,
        completed_gate_outs=completed_outs,
        avg_dwell_minutes=avg_dwell,
    )

    return AnalyticsDashboardResponse(
        timestamp=now_str,
        kpis=kpis,
        container_status_breakdown=container_breakdown,
        vessel_status_breakdown=vessel_breakdown,
        yard_zones=zone_metrics,
        pending_pickups=pending_items,
    )
