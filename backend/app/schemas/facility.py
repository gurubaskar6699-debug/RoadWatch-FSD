from typing import Any
from pydantic import BaseModel, ConfigDict


class FacilityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    facility_type: str
    latitude: float
    longitude: float
    area: str
    capabilities: list[str]
    availability_status: str
    data_source: str
    is_sample_data: bool
    phone_display: str


class RouteEstimateOut(BaseModel):
    origin_latitude: float
    origin_longitude: float
    destination_latitude: float
    destination_longitude: float
    route_status: str
    road_distance_km: float | None
    estimated_travel_minutes: float | None
    straight_line_reference_km: float
    geometry: list[list[float]] | None = None
    data_source: str
    fallback_reason: str | None = None
    limitations: str
    is_simulated_estimation: bool = True


class FacilityRecommendationOut(BaseModel):
    facility: FacilityOut
    straight_line_reference_km: float
    road_distance_km: float | None
    estimated_travel_minutes: float | None
    route_status: str
    route_source: str
    fallback_reason: str | None = None
    recommendation_notes: list[str]
    acceptance_disclaimer: str


class NearbyFacilitiesResponse(BaseModel):
    origin_latitude: float
    origin_longitude: float
    recommendations: list[FacilityRecommendationOut]
    routing_limitations: str
    sample_data_notice: str
    metadata: dict[str, Any] = {}
