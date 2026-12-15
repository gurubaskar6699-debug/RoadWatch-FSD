from app.api.routes import facilities as facilities_route
from app.schemas.dispatch import DISPATCH_STAGES
from app.services import facility_service, routing_service


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"


def test_incident_creation_retrieval_and_database_persistence(client, db_session_factory):
    payload = {
        "incident_type": "collision",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "location_label": "MG Road Metro Pillar 124",
        "description": "Two-car rear collision blocking left lane.",
        "reported_injury_severity": "severe",
        "people_involved": 3,
        "road_blockage": "partial_lane",
        "immediate_hazards": ["fuel_leak"],
        "reporter_contact": "9800000000",
        "is_simulated": False,
    }
    created = client.post("/api/incidents", json=payload)
    assert created.status_code == 201
    inc = created.json()
    inc_id = inc["id"]
    assert inc_id.startswith("INC-")
    assert inc["priority"] == "CRITICAL"
    assert inc["status"] == "triaged"

    fetched = client.get(f"/api/incidents/{inc_id}")
    assert fetched.status_code == 200
    assert fetched.json()["location_label"] == "MG Road Metro Pillar 124"

    listed = client.get("/api/incidents")
    assert listed.status_code == 200
    assert any(item["id"] == inc_id for item in listed.json())

    # Confirm actual SQLite persistence in a fresh Session
    with db_session_factory() as db:
        from app.database.models import IncidentModel

        row = db.get(IncidentModel, inc_id)
        assert row is not None
        assert row.priority == "CRITICAL"


def test_invalid_coordinates_and_api_errors(client):
    bad_coords = {
        "incident_type": "collision",
        "latitude": 125.0,
        "longitude": 77.59,
        "location_label": "Invalid Zone",
        "description": "Coordinate range test",
    }
    res = client.post("/api/incidents", json=bad_coords)
    assert res.status_code == 422

    missing_inc = client.get("/api/incidents/INC-NONEXISTENT")
    assert missing_inc.status_code == 404

    missing_triage = client.post("/api/triage/INC-NONEXISTENT")
    assert missing_triage.status_code == 404

    bad_nearby = client.get("/api/facilities/nearby?lat=99&lng=77")
    assert bad_nearby.status_code == 422


def test_triage_endpoint_updates_priority(client):
    create_res = client.post(
        "/api/incidents",
        json={
            "incident_type": "rollover",
            "latitude": 12.9352,
            "longitude": 77.6245,
            "location_label": "Koramangala 4th Block",
            "description": "Rollover crash near junction.",
            "reported_injury_severity": "critical_life_threatening",
            "people_involved": 4,
            "road_blockage": "full_carriageway",
            "immediate_hazards": ["trapped_occupants"],
            "auto_assess_priority": False,
        },
    )
    assert create_res.status_code == 201
    inc = create_res.json()
    assert inc["priority"] is None

    triage_res = client.post(f"/api/triage/{inc['id']}")
    assert triage_res.status_code == 200
    triage = triage_res.json()
    assert triage["priority_level"] == "CRITICAL"
    assert triage["requires_human_review"] is True
    assert len(triage["reasons"]) >= 3


def test_facility_recommendation_and_route_endpoints(client, monkeypatch):
    monkeypatch.setattr(
        facility_service,
        "estimate_road_matrix",
        lambda _lat, _lng, dests: ([(round(2.0 + idx * 0.7, 2), round(6.0 + idx * 2.0, 1)) for idx, _ in enumerate(dests)], "osrm_verified", None),
    )
    monkeypatch.setattr(
        facilities_route,
        "estimate_road_route",
        lambda origin_lat, origin_lng, dest_lat, dest_lng: routing_service.RouteEstimateOut(
            origin_latitude=origin_lat,
            origin_longitude=origin_lng,
            destination_latitude=dest_lat,
            destination_longitude=dest_lng,
            route_status="osrm_verified",
            road_distance_km=2.45,
            estimated_travel_minutes=7.5,
            straight_line_reference_km=1.8,
            geometry=[[origin_lat, origin_lng], [dest_lat, dest_lng]],
            data_source="OSRM Mock",
            limitations="Mock test",
        ),
    )

    nearby = client.get("/api/facilities/nearby?lat=12.9177&lng=77.6238&limit=4")
    assert nearby.status_code == 200
    data = nearby.json()
    assert len(data["recommendations"]) == 4
    assert data["recommendations"][0]["road_distance_km"] == 2.0
    assert data["recommendations"][0]["facility"]["availability_status"] == "Unknown"

    route = client.get("/api/routes/estimate?origin_lat=12.9177&origin_lng=77.6238&dest_lat=12.9296&dest_lng=77.6208")
    assert route.status_code == 200
    assert route.json()["road_distance_km"] == 2.45


def test_dispatch_lifecycle_duplicate_prevention_and_persistent_history(client, db_session_factory):
    inc_res = client.post(
        "/api/incidents",
        json={
            "incident_type": "pedestrian_hit",
            "latitude": 12.9716,
            "longitude": 77.5946,
            "location_label": "Trinity Circle",
            "description": "Pedestrian struck at crosswalk.",
            "reported_injury_severity": "severe",
            "people_involved": 2,
            "road_blockage": "partial_lane",
            "immediate_hazards": ["heavy_traffic_exposure"],
        },
    )
    inc_id = inc_res.json()["id"]

    # Must enforce human confirmation
    unconfirmed = client.post(
        "/api/dispatches",
        json={
            "incident_id": inc_id,
            "facility_id": "FAC-BLR-001",
            "human_confirmed": False,
        },
    )
    assert unconfirmed.status_code == 400

    # Create valid dispatch
    created = client.post(
        "/api/dispatches",
        json={
            "incident_id": inc_id,
            "facility_id": "FAC-BLR-001",
            "human_confirmed": True,
            "confirmed_by": "Operator A",
            "is_simulated": True,
            "estimated_distance_km": 4.2,
            "estimated_duration_min": 11.0,
            "route_source": "osrm",
        },
    )
    assert created.status_code == 201
    dispatch = created.json()
    dispatch_id = dispatch["id"]
    assert dispatch_id.startswith("SOS-")
    assert dispatch["current_stage"] == "SOS Triggered"
    assert len(dispatch["events"]) == 1

    # Duplicate active dispatch prevented -> 409 Conflict
    dup = client.post(
        "/api/dispatches",
        json={
            "incident_id": inc_id,
            "facility_id": "FAC-BLR-002",
            "human_confirmed": True,
        },
    )
    assert dup.status_code == 409

    # Invalid skip stage -> 400 Bad Request
    bad_jump = client.patch(
        f"/api/dispatches/{dispatch_id}/stage",
        json={"next_stage": "On Scene"},
    )
    assert bad_jump.status_code == 400

    # Progress cleanly through all remaining 6 transitions to Resolved
    for expected_stage in DISPATCH_STAGES[1:]:
        step_res = client.patch(
            f"/api/dispatches/{dispatch_id}/stage",
            json={"next_stage": expected_stage, "event_note": f"Confirmed {expected_stage}"},
        )
        assert step_res.status_code == 200
        assert step_res.json()["current_stage"] == expected_stage

    # Advancing resolved dispatch prevented -> 409 Conflict
    after_resolved = client.patch(f"/api/dispatches/{dispatch_id}/stage", json={})
    assert after_resolved.status_code == 409

    # Persistent history matches all 7 stages in SQLite
    hist = client.get(f"/api/dispatches/{dispatch_id}/history")
    assert hist.status_code == 200
    events = hist.json()
    assert [e["stage"] for e in events] == list(DISPATCH_STAGES)

    final_inc = client.get(f"/api/incidents/{inc_id}").json()
    assert final_inc["status"] == "resolved"
