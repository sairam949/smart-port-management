from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.yard import YardSlot, ContainerAllocation
from app.models.container import Container

def score_slot_for_container(slot: YardSlot, container: Container, current_occupancy_by_row: Dict[str, int]) -> Dict[str, Any]:
    """
    Optimization scoring function:
    1. Zone Compatibility (Reefer -> Zone B, Hazmat -> Zone C, Dry -> Zone A)
    2. Weight Stability (Heavier containers >= 20T belong on ground level Row 01)
    3. Congestion Minimization (Penalizes rows that are already congested)
    """
    score = 50.0  # Base score
    reasons = []

    c_type = (container.container_type or "40FT_DRY").upper()
    c_weight = container.weight_tons or 18.0
    zone_name = slot.yard_zone.upper()

    # 1. Zone Compatibility Check
    if "REEFER" in c_type:
        if "ZONE B" in zone_name or "REEFER" in zone_name:
            score += 40.0
            reasons.append("Dedicated electrical reefer plug point available in Zone B")
        else:
            score -= 30.0
            reasons.append("Non-reefer zone lacks active cooling power infrastructure")
    elif "HAZMAT" in c_type:
        if "ZONE C" in zone_name or "HAZMAT" in zone_name:
            score += 45.0
            reasons.append("Meets IMDG hazardous containment isolation regulations")
        else:
            score -= 40.0
            reasons.append("Hazardous cargo requires specialized containment buffer")
    else:  # Standard Dry Containers
        if "ZONE A" in zone_name or "DRY" in zone_name:
            score += 35.0
            reasons.append("Standard high-throughput dry cargo block")
        else:
            score += 10.0

    # 2. Weight Distribution & Ground Stability Check
    # Slots coded as "X-R01-S01": R01 represents ground tier
    is_ground_row = "-R01-" in slot.slot_code
    if c_weight >= 20.0:
        if is_ground_row:
            score += 15.0
            reasons.append(f"Heavy gross weight ({c_weight}T) allocated to ground tier Row 01 for stack stability")
        else:
            score -= 10.0
            reasons.append(f"Heavy unit ({c_weight}T) preferably stacked lower to prevent top-heaviness")
    else:
        score += 5.0

    # 3. Crane Move & Congestion Minimization
    row_key = slot.slot_code[:5]  # e.g. "A-R01"
    row_congestion = current_occupancy_by_row.get(row_key, 0)
    if row_congestion <= 2:
        score += 10.0
        reasons.append("Low row congestion allows fast RTG crane access")
    else:
        score -= 5.0
        reasons.append("Moderate row density may increase crane travel time")

    # Normalize final score between 10% and 99%
    confidence_pct = max(10, min(99, int(score)))

    return {
        "slot_id": slot.id,
        "slot_code": slot.slot_code,
        "yard_zone": slot.yard_zone,
        "confidence_score": confidence_pct,
        "primary_reason": reasons[0] if reasons else "Optimal open slot",
        "all_reasons": reasons,
    }

def recommend_optimal_slots(db: Session, container_id: str, top_k: int = 3, owner_id: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Evaluates all vacant yard slots and returns the top K recommended candidates.
    """
    c_filter = Container.owner_id.is_(None) if owner_id is None else Container.owner_id == owner_id
    s_filter = YardSlot.owner_id.is_(None) if owner_id is None else YardSlot.owner_id == owner_id
    container = db.query(Container).filter(Container.id == container_id, c_filter).first()
    if not container:
        return []

    # Get all active vacant slots (released_at is not None or no allocation)
    all_slots = db.query(YardSlot).filter(YardSlot.is_active.is_(True), s_filter).all()
    slot_ids = {s.id for s in all_slots}
    active_allocs = (
        db.query(ContainerAllocation)
        .filter(
            ContainerAllocation.released_at.is_(None),
            ContainerAllocation.yard_slot_id.in_(slot_ids) if slot_ids else False,
        )
        .all()
    )
    occupied_slot_ids = {a.yard_slot_id for a in active_allocs}

    vacant_slots = [s for s in all_slots if s.id not in occupied_slot_ids]
    if not vacant_slots:
        return []

    # Calculate row congestion
    occupancy_by_row: Dict[str, int] = {}
    for a in active_allocs:
        if a.yard_slot:
            rk = a.yard_slot.slot_code[:5]
            occupancy_by_row[rk] = occupancy_by_row.get(rk, 0) + 1

    scored = []
    for s in vacant_slots:
        res = score_slot_for_container(s, container, occupancy_by_row)
        scored.append(res)

    # Sort descending by confidence score
    scored.sort(key=lambda x: x["confidence_score"], reverse=True)
    return scored[:top_k]
