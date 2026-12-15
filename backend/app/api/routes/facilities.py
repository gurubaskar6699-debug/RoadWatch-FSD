from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.facility import NearbyFacilitiesResponse, RouteEstimateOut
from app.services.facility_service import recommend_nearby_facilities
from app.services.routing_service import estimate_road_route


router = APIRouter(tags=["Facilities & Routing"])


@router.get("/api/facilities/nearby", response_model=NearbyFacilitiesResponse)
def api_nearby_facilities(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    limit: int = Query(default=5, ge=1, le=20),
    facility_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return recommend_nearby_facilities(
        db=db,
        latitude=lat,
        longitude=lng,
        limit=limit,
        facility_type=facility_type,
    )


@router.get("/api/routes/estimate", response_model=RouteEstimateOut)
def api_estimate_route(
    origin_lat: float = Query(..., ge=-90.0, le=90.0),
    origin_lng: float = Query(..., ge=-180.0, le=180.0),
    dest_lat: float = Query(..., ge=-90.0, le=90.0),
    dest_lng: float = Query(..., ge=-180.0, le=180.0),
):
    return estimate_road_route(
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        dest_lat=dest_lat,
        dest_lng=dest_lng,
    )
