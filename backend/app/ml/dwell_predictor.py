from typing import Dict, Any, Optional
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.gate import GateTransaction, Truck
from app.models.yard import ContainerAllocation, YardSlot

def predict_dwell_and_turnaround(db: Session, container_type: Optional[str] = "40FT_DRY", weight_tons: Optional[float] = 18.0, owner_id: Optional[str] = None) -> Dict[str, Any]:
    """
    Turnaround & Dwell Estimation Model:
    Calculates estimated gate throughput and yard dwell time based on terminal load.
    """
    t_filter = Truck.owner_id.is_(None) if owner_id is None else Truck.owner_id == owner_id
    s_filter = YardSlot.owner_id.is_(None) if owner_id is None else YardSlot.owner_id == owner_id

    # 1. Count active vehicles inside port
    active_trucks = (
        db.query(GateTransaction)
        .join(GateTransaction.truck)
        .filter(GateTransaction.gate_out_at.is_(None), t_filter)
        .count()
    )

    # 2. Count active containers in yard
    yard_units = (
        db.query(ContainerAllocation)
        .join(ContainerAllocation.yard_slot)
        .filter(ContainerAllocation.released_at.is_(None), s_filter)
        .count()
    )

    # Base turnaround duration in minutes
    base_gate_turnaround = 15.0

    # Traffic congestion coefficient: +2.5 minutes per active truck inside terminal
    congestion_delay = active_trucks * 2.5

    # Cargo type handling factor
    c_type = (container_type or "40FT_DRY").upper()
    handling_delay = 0.0
    if "REEFER" in c_type:
        handling_delay = 8.0  # Temperature & generator inspection
    elif "HAZMAT" in c_type:
        handling_delay = 12.0  # Document safety verification

    estimated_gate_turnaround_mins = int(base_gate_turnaround + congestion_delay + handling_delay)

    # Estimated yard storage dwell hours
    base_dwell_hours = 36.0  # Average 1.5 days
    if yard_units > 20:
        base_dwell_hours += (yard_units - 20) * 1.2
    
    congestion_level = "LOW"
    if active_trucks >= 8:
        congestion_level = "HIGH"
    elif active_trucks >= 4:
        congestion_level = "MODERATE"

    return {
        "active_trucks_in_terminal": active_trucks,
        "total_containers_in_yard": yard_units,
        "terminal_congestion_level": congestion_level,
        "predicted_gate_turnaround_mins": estimated_gate_turnaround_mins,
        "predicted_yard_dwell_hours": round(base_dwell_hours, 1),
        "model_version": "v1.2-light-gradient",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
