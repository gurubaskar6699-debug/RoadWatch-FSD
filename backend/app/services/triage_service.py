from datetime import datetime, timezone
from app.database.models import IncidentModel
from app.schemas.incident import TriageFactor, TriageResultSchema, normalize_hazard_key


TRIAGE_DISCLAIMER = (
    "Decision-support aid only. Rule-based operational priority estimation — "
    "not a medical diagnosis or validated clinical triage system. Human operator "
    "verification is required before initiating dispatch."
)

INJURY_WEIGHTS = {
    "critical_life_threatening": (45, "Critical/life-threatening injuries reported"),
    "severe": (32, "Severe trauma or bleeding reported"),
    "moderate": (18, "Moderate injuries reported"),
    "minor": (8, "Minor injuries reported"),
    "unknown": (15, "Injury status unconfirmed — precautionary buffer applied"),
    "none": (0, "No physical injuries reported"),
}

BLOCKAGE_WEIGHTS = {
    "full_carriageway": (15, "Full carriageway blocked — elevated secondary crash and access risk"),
    "partial_lane": (8, "Partial lane blockage impeding traffic flow"),
    "unknown": (5, "Road blockage status unverified"),
    "none": (0, "No carriageway blockage reported"),
}

HAZARD_WEIGHTS = {
    "fire_smoke": (22, "Active fire or smoke hazard present"),
    "trapped_occupants": (22, "Occupants reportedly trapped requiring extrication"),
    "downed_power_line": (20, "Live electrical / downed power line hazard reported"),
    "chemical_spill": (18, "Hazardous cargo or chemical spill reported"),
    "fuel_leak": (14, "Flammable fuel or oil spill reported"),
    "poor_visibility": (10, "Poor visibility / fog or unlit corridor hazard"),
    "heavy_traffic_exposure": (8, "High-speed or heavy traffic exposure around scene"),
    "none": (0, "No secondary physical hazards flagged"),
}

HIGH_RISK_CATEGORIES = {"multi_vehicle_pileup", "rollover", "pedestrian_hit", "heavy_vehicle_crash"}
MEDIUM_RISK_CATEGORIES = {"collision", "two_wheeler_crash", "road_accident", "road_debris"}


def assess_incident_priority(incident: IncidentModel) -> TriageResultSchema:
    """Compute a transparent, rule-based operational priority assessment."""
    factors: list[TriageFactor] = []
    reasons: list[str] = []
    score = 0

    injury_key = (incident.reported_injury_severity or "unknown").lower()
    injury_pts, injury_note = INJURY_WEIGHTS.get(injury_key, (15, "Injury severity unverified"))
    score += injury_pts
    factors.append(
        TriageFactor(
            factor="reported_injury_severity",
            value=injury_key,
            points=injury_pts,
            rationale=injury_note,
        )
    )
    if injury_pts > 0:
        reasons.append(injury_note)

    people = max(1, int(incident.people_involved or 1))
    if people >= 4:
        people_pts, people_note = 18, f"Multi-casualty scale ({people} people involved)"
    elif people >= 2:
        people_pts, people_note = 10, f"Multiple people involved ({people})"
    else:
        people_pts, people_note = 4, "Single person involved"
    score += people_pts
    factors.append(
        TriageFactor(
            factor="people_involved",
            value=people,
            points=people_pts,
            rationale=people_note,
        )
    )
    if people >= 2:
        reasons.append(people_note)

    blockage_key = (incident.road_blockage or "unknown").lower()
    block_pts, block_note = BLOCKAGE_WEIGHTS.get(blockage_key, (5, "Road blockage status unverified"))
    score += block_pts
    factors.append(
        TriageFactor(
            factor="road_blockage",
            value=blockage_key,
            points=block_pts,
            rationale=block_note,
        )
    )
    if block_pts >= 8:
        reasons.append(block_note)

    hazards = list(incident.immediate_hazards or [])
    normalized_hazards: list[str] = []
    hazard_pts = 0
    matched_hazard_notes: list[str] = []
    for raw_hazard in hazards:
        key = normalize_hazard_key(str(raw_hazard))
        if key not in normalized_hazards:
            normalized_hazards.append(key)
        else:
            continue
        pts, note = HAZARD_WEIGHTS.get(key, (6, f"Reported scene hazard: {key}"))
        if pts > 0:
            hazard_pts += pts
            matched_hazard_notes.append(note)
    hazard_pts = min(hazard_pts, 45)
    score += hazard_pts
    factors.append(
        TriageFactor(
            factor="immediate_hazards",
            value=normalized_hazards,
            points=hazard_pts,
            rationale="; ".join(matched_hazard_notes) if matched_hazard_notes else "No immediate hazards listed",
        )
    )
    reasons.extend(matched_hazard_notes)

    category_key = (incident.incident_type or "collision").lower().replace(" ", "_")
    if category_key in HIGH_RISK_CATEGORIES:
        cat_pts, cat_note = 12, f"High-impact accident category ({category_key})"
    elif category_key in MEDIUM_RISK_CATEGORIES:
        cat_pts, cat_note = 8, f"Active traffic crash category ({category_key})"
    else:
        cat_pts, cat_note = 4, f"Road hazard / incident category ({category_key})"
    score += cat_pts
    factors.append(
        TriageFactor(
            factor="incident_category",
            value=category_key,
            points=cat_pts,
            rationale=cat_note,
        )
    )
    if cat_pts >= 10:
        reasons.append(cat_note)

    if score >= 65 or injury_key == "critical_life_threatening":
        priority_level = "CRITICAL"
    elif score >= 42:
        priority_level = "HIGH"
    elif score >= 24:
        priority_level = "MEDIUM"
    else:
        priority_level = "LOW"

    if not reasons:
        reasons.append("Routine operational monitoring based on low reported severity and hazards.")

    return TriageResultSchema(
        incident_id=incident.id,
        priority_level=priority_level,
        score=score,
        reasons=reasons,
        factors_considered=factors,
        timestamp=datetime.now(timezone.utc),
        requires_human_review=True,
        disclaimer=TRIAGE_DISCLAIMER,
    )
