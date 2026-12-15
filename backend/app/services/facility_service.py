import json
from pathlib import Path
from sqlalchemy.orm import Session

from app.database.models import FacilityModel
from app.schemas.facility import (
    FacilityOut,
    FacilityRecommendationOut,
    NearbyFacilitiesResponse,
)
from app.services.routing_service import (
    PUBLIC_OSRM_LIMITATIONS,
    calculate_haversine_km,
    estimate_road_matrix,
)


SEED_FILE = Path(__file__).resolve().parents[1] / "seed" / "facilities.json"


def seed_facilities_if_empty(db: Session) -> None:
    """Load sample facility directory idempotently if facilities table is empty."""
    if db.query(FacilityModel.id).first() is not None:
        return
    with SEED_FILE.open("r", encoding="utf-8") as handle:
        entries = json.load(handle)
    for item in entries:
        db.add(FacilityModel(**item))
    db.commit()


def recommend_nearby_facilities(
    db: Session,
    latitude: float,
    longitude: float,
    limit: int = 5,
    facility_type: str | None = None,
) -> NearbyFacilitiesResponse:
    """Recommend nearby facilities using road travel estimates when OSRM is reachable."""
    seed_facilities_if_empty(db)

    query = db.query(FacilityModel)
    if facility_type and facility_type != "all":
        query = query.filter(FacilityModel.facility_type == facility_type)
    facilities = query.all()

    scored: list[tuple[FacilityModel, float]] = []
    for fac in facilities:
        straight_km = calculate_haversine_km(latitude, longitude, fac.latitude, fac.longitude)
        scored.append((fac, straight_km))

    scored.sort(key=lambda pair: pair[1])
    candidates = scored[: max(1, min(limit, len(scored)))]

    matrix_results, route_status, fallback_reason = estimate_road_matrix(
        latitude,
        longitude,
        [(fac.latitude, fac.longitude) for fac, _ in candidates],
    )

    recommendations: list[FacilityRecommendationOut] = []
    for idx, (fac, straight_km) in enumerate(candidates):
        road_km, travel_min = matrix_results[idx] if idx < len(matrix_results) else (None, None)
        notes = [f"Capabilities: {', '.join(fac.capabilities)}"]
        if fac.availability_status == "Unknown":
            notes.append("Live bed/unit capacity unverified — marked Unknown.")
        if road_km is None:
            notes.append("Road travel distance unavailable (OSRM fallback active).")

        recommendations.append(
            FacilityRecommendationOut(
                facility=FacilityOut.model_validate(fac),
                straight_line_reference_km=straight_km,
                road_distance_km=road_km,
                estimated_travel_minutes=travel_min,
                route_status=route_status if road_km is not None else "fallback_routing_unavailable",
                route_source=(
                    "OSRM Driving Table (Estimated Road Time/Distance)"
                    if road_km is not None
                    else "Fallback Only — Road Route Unavailable"
                ),
                fallback_reason=fallback_reason,
                recommendation_notes=notes,
                acceptance_disclaimer=(
                    "Demonstration recommendation only — no live hospital has received "
                    "or accepted an emergency request."
                ),
            )
        )

    # Sort primarily by road travel time when available, keeping straight-line order as tie-breaker
    recommendations.sort(
        key=lambda rec: (
            rec.estimated_travel_minutes if rec.estimated_travel_minutes is not None else 10**9,
            rec.straight_line_reference_km,
        )
    )

    return NearbyFacilitiesResponse(
        origin_latitude=latitude,
        origin_longitude=longitude,
        recommendations=recommendations,
        routing_limitations=PUBLIC_OSRM_LIMITATIONS,
        sample_data_notice=(
            "All listed facilities use sample demonstration metadata with unverified ('Unknown') "
            "live availability. No real emergency facility integration is implied."
        ),
        metadata={"candidate_count": len(recommendations), "route_status": route_status},
    )
