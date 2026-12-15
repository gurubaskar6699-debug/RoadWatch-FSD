import httpx

from app.database.models import IncidentModel
from app.services import facility_service, routing_service
from app.services.triage_service import assess_incident_priority


def test_triage_engine_critical_multi_hazard():
    inc = IncidentModel(
        id="INC-2026-TST001",
        incident_type="multi_vehicle_pileup",
        latitude=12.9177,
        longitude=77.6238,
        location_label="Silk Board Flyover",
        description="Pileup with trapped passengers and smoke.",
        reported_injury_severity="critical_life_threatening",
        people_involved=5,
        road_blockage="full_carriageway",
        immediate_hazards=["trapped_occupants", "fire_smoke"],
        status="reported",
        is_simulated=False,
    )
    result = assess_incident_priority(inc)
    assert result.priority_level == "CRITICAL"
    assert result.score >= 65
    assert result.requires_human_review is True
    assert "decision-support" in result.disclaimer.lower()
    assert len(result.reasons) >= 3
    assert len(result.factors_considered) == 5


def test_triage_engine_low_priority_minor_incident():
    inc = IncidentModel(
        id="INC-2026-TST002",
        incident_type="highway_breakdown_hazard",
        latitude=12.9716,
        longitude=77.5946,
        location_label="MG Road Layby",
        description="Disabled car pulled over onto shoulder.",
        reported_injury_severity="none",
        people_involved=1,
        road_blockage="none",
        immediate_hazards=[],
        status="reported",
        is_simulated=False,
    )
    result = assess_incident_priority(inc)
    assert result.priority_level == "LOW"
    assert result.score < 24
    assert result.requires_human_review is True


def test_routing_osrm_success_and_fallback_never_fakes_road_distance(monkeypatch):
    class MockSuccessResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "code": "Ok",
                "routes": [
                    {
                        "distance": 4320.0,
                        "duration": 540.0,
                        "geometry": {
                            "coordinates": [[77.5946, 12.9716], [77.6015, 12.9602]]
                        },
                    }
                ],
            }

    class MockSuccessClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, *args, **kwargs):
            return MockSuccessResponse()

    monkeypatch.setattr(routing_service.httpx, "Client", MockSuccessClient)
    ok_route = routing_service.estimate_road_route(12.9716, 77.5946, 12.9602, 77.6015)
    assert ok_route.route_status == "osrm_verified"
    assert ok_route.road_distance_km == 4.32
    assert ok_route.estimated_travel_minutes == 9.0
    assert ok_route.geometry == [[12.9716, 77.5946], [12.9602, 77.6015]]

    class MockFailingClient(MockSuccessClient):
        def get(self, *args, **kwargs):
            raise httpx.ConnectTimeout("Timed out")

    monkeypatch.setattr(routing_service.httpx, "Client", MockFailingClient)
    fallback = routing_service.estimate_road_route(12.9716, 77.5946, 12.9602, 77.6015)
    assert fallback.route_status == "fallback_routing_unavailable"
    assert fallback.road_distance_km is None
    assert fallback.estimated_travel_minutes is None
    assert fallback.straight_line_reference_km > 0
    assert fallback.geometry is None
    assert "Timed out" in fallback.fallback_reason


def test_facility_recommendations_unknown_availability_and_no_invented_beds(db_session_factory, monkeypatch):
    monkeypatch.setattr(
        facility_service,
        "estimate_road_matrix",
        lambda *_args, **_kwargs: ([(None, None)] * 5, "fallback_routing_unavailable", "Offline"),
    )
    with db_session_factory() as db:
        resp = facility_service.recommend_nearby_facilities(db, 12.9177, 77.6238, limit=5)
        assert len(resp.recommendations) == 5
        for rec in resp.recommendations:
            assert rec.facility.availability_status == "Unknown"
            assert rec.facility.is_sample_data is True
            assert rec.road_distance_km is None
            assert rec.route_status == "fallback_routing_unavailable"
