import math
import httpx

from app.core.config import settings
from app.schemas.facility import RouteEstimateOut


PUBLIC_OSRM_LIMITATIONS = (
    "Road distances and travel times are estimated using the public OSRM demo server over "
    "OpenStreetMap road geometry. They do not account for live traffic congestion, weather, road closures, "
    "or emergency vehicle priority preemption, and availability depends on public service reachability."
)


def calculate_haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate geodesic straight-line distance in kilometers (reference ordering only — NOT road distance)."""
    earth_radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(earth_radius_km * c, 2)


def estimate_road_route(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    osrm_base_url: str | None = None,
    timeout_seconds: float | None = None,
) -> RouteEstimateOut:
    """Fetch a driving route from OSRM; return an explicit fallback when unavailable."""
    straight_km = calculate_haversine_km(origin_lat, origin_lng, dest_lat, dest_lng)
    base_url = (osrm_base_url or settings.osrm_base_url).rstrip("/")
    timeout = timeout_seconds if timeout_seconds is not None else settings.osrm_timeout_seconds

    url = f"{base_url}/route/v1/driving/{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
    params = {"overview": "full", "geometries": "geojson"}

    try:
        with httpx.Client(timeout=timeout) as client:
            response = client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()

        routes = payload.get("routes") or []
        if payload.get("code") != "Ok" or not routes:
            raise ValueError(payload.get("message") or "OSRM returned no drivable routes")

        best = routes[0]
        road_km = round(float(best["distance"]) / 1000.0, 2)
        duration_min = round(float(best["duration"]) / 60.0, 1)
        raw_coords = best.get("geometry", {}).get("coordinates") or []
        # Convert GeoJSON [lng, lat] pairs to Leaflet-ready [lat, lng] coordinates
        geometry = [[float(coord[1]), float(coord[0])] for coord in raw_coords if len(coord) >= 2]

        return RouteEstimateOut(
            origin_latitude=origin_lat,
            origin_longitude=origin_lng,
            destination_latitude=dest_lat,
            destination_longitude=dest_lng,
            route_status="osrm_verified",
            road_distance_km=road_km,
            estimated_travel_minutes=duration_min,
            straight_line_reference_km=straight_km,
            geometry=geometry,
            data_source="OSRM / OpenStreetMap Driving Route (Estimated)",
            fallback_reason=None,
            limitations=PUBLIC_OSRM_LIMITATIONS,
            is_simulated_estimation=True,
        )
    except Exception as exc:
        return RouteEstimateOut(
            origin_latitude=origin_lat,
            origin_longitude=origin_lng,
            destination_latitude=dest_lat,
            destination_longitude=dest_lng,
            route_status="fallback_routing_unavailable",
            road_distance_km=None,
            estimated_travel_minutes=None,
            straight_line_reference_km=straight_km,
            geometry=None,
            data_source="Routing Provider Unavailable (Straight-Line Reference Only — NOT Road Distance)",
            fallback_reason=f"OSRM routing failed: {exc}",
            limitations=PUBLIC_OSRM_LIMITATIONS,
            is_simulated_estimation=True,
        )


def estimate_road_matrix(
    origin_lat: float,
    origin_lng: float,
    destinations: list[tuple[float, float]],
    osrm_base_url: str | None = None,
    timeout_seconds: float | None = None,
) -> tuple[list[tuple[float | None, float | None]], str, str | None]:
    """Batch query OSRM Table API for one origin to N destinations.

    Returns ([(road_km, duration_min), ...], route_status, fallback_reason).
    Never substitutes straight-line distance for road distance when OSRM fails.
    """
    if not destinations:
        return [], "no_destinations", None

    base_url = (osrm_base_url or settings.osrm_base_url).rstrip("/")
    timeout = timeout_seconds if timeout_seconds is not None else settings.osrm_timeout_seconds
    coords = ";".join(
        [f"{origin_lng},{origin_lat}"] + [f"{lng},{lat}" for lat, lng in destinations]
    )
    dest_indices = ";".join(str(i) for i in range(1, len(destinations) + 1))
    url = f"{base_url}/table/v1/driving/{coords}"
    params = {"sources": "0", "destinations": dest_indices, "annotations": "distance,duration"}

    try:
        with httpx.Client(timeout=timeout) as client:
            response = client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()

        if payload.get("code") != "Ok":
            raise ValueError(payload.get("message") or "OSRM matrix returned non-Ok code")

        distances = (payload.get("distances") or [[]])[0]
        durations = (payload.get("durations") or [[]])[0]

        results: list[tuple[float | None, float | None]] = []
        for idx in range(len(destinations)):
            raw_dist = distances[idx] if idx < len(distances) else None
            raw_dur = durations[idx] if idx < len(durations) else None
            road_km = round(float(raw_dist) / 1000.0, 2) if raw_dist is not None else None
            dur_min = round(float(raw_dur) / 60.0, 1) if raw_dur is not None else None
            results.append((road_km, dur_min))

        return results, "osrm_verified", None
    except Exception as exc:
        empty = [(None, None) for _ in destinations]
        return empty, "fallback_routing_unavailable", f"OSRM table lookup failed: {exc}"
