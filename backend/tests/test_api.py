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
    assert inc["reporter_contact"] == "******0000"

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


def test_incident_preserves_original_id_and_blocks_duplicate_creation(client):
    res1 = client.post(
        "/api/incidents",
        json={
            "id": "INC-ORIG-77",
            "incident_type": "heavy_vehicle_crash",
            "latitude": 12.9177,
            "longitude": 77.6238,
            "location_label": "Silk Board Ramp",
            "description": "Original ID preservation test.",
            "reported_injury_severity": "moderate",
            "immediate_hazards": ["fire_or_smoke", "chemical_spill"],
        },
    )
    assert res1.status_code == 201
    body = res1.json()
    assert body["id"] == "INC-ORIG-77"
    assert body["immediate_hazards"] == ["fire_smoke", "chemical_spill"]

    dup = client.post(
        "/api/incidents",
        json={
            "id": "INC-ORIG-77",
            "incident_type": "collision",
            "latitude": 12.9177,
            "longitude": 77.6238,
            "location_label": "Silk Board Ramp",
            "description": "Duplicate ID attempt.",
        },
    )
    assert dup.status_code == 409


def test_safe_demo_reset_requires_confirmation_and_preserves_real_records(client, db_session_factory):
    # Genuine incident + dispatch (even if client omits or passes is_simulated=True, dispatch derives from incident)
    real_inc_res = client.post(
        "/api/incidents",
        json={
            "incident_type": "collision",
            "latitude": 12.9716,
            "longitude": 77.5946,
            "location_label": "MG Road Genuine Accident",
            "description": "Genuine user-reported incident.",
            "reported_injury_severity": "severe",
            "is_simulated": False,
        },
    )
    real_inc_id = real_inc_res.json()["id"]
    real_disp_res = client.post(
        "/api/dispatches",
        json={
            "incident_id": real_inc_id,
            "facility_id": "FAC-BLR-001",
            "human_confirmed": True,
            "confirmed_by": "Genuine Operator",
            "is_simulated": True,
        },
    )
    assert real_disp_res.status_code == 201
    real_disp_body = real_disp_res.json()
    real_disp_id = real_disp_body["id"]
    assert real_disp_body["is_simulated"] is False

    # Advance genuine dispatch to Stage 2 ("Triage")
    stage2_res = client.patch(f"/api/dispatches/{real_disp_id}/stage", json={"event_note": "Genuine triage"})
    assert stage2_res.status_code == 200
    assert stage2_res.json()["current_stage"] == "Triage"

    # Simulated incident creates a simulated dispatch even when is_simulated is omitted
    sim_inc_res = client.post(
        "/api/incidents",
        json={
            "incident_type": "multi_vehicle_pileup",
            "latitude": 13.0358,
            "longitude": 77.597,
            "location_label": "Hebbal Simulated Drill",
            "description": "Hackathon simulated drill.",
            "is_simulated": True,
        },
    )
    sim_inc_id = sim_inc_res.json()["id"]
    sim_disp_res = client.post(
        "/api/dispatches",
        json={
            "incident_id": sim_inc_id,
            "facility_id": "FAC-BLR-001",
            "human_confirmed": True,
            "confirmed_by": "Demo Drill",
        },
    )
    assert sim_disp_res.status_code == 201
    sim_disp_body = sim_disp_res.json()
    sim_disp_id = sim_disp_body["id"]
    assert sim_disp_body["is_simulated"] is True

    # Simulate an unverified DB dispatch flagged is_simulated=True linked to a genuine incident
    with db_session_factory() as db:
        from app.database.models import DispatchEventModel, DispatchModel, IncidentModel

        genuine_2 = IncidentModel(
            id="INC-GEN-SAFE",
            incident_type="collision",
            latitude=12.9352,
            longitude=77.6245,
            location_label="Koramangala Safe Record",
            description="Genuine incident with mismatched dispatch flag.",
            is_simulated=False,
            status="escalated",
        )
        mismatched_disp = DispatchModel(
            id="SOS-2026-999",
            incident_id="INC-GEN-SAFE",
            facility_id="FAC-BLR-002",
            current_stage="SOS Triggered",
            current_stage_index=0,
            status="active",
            is_simulated=True,
            human_confirmed=True,
            confirmed_by="Legacy Caller",
        )
        mismatched_event = DispatchEventModel(
            dispatch_id="SOS-2026-999",
            stage="SOS Triggered",
            event_note="Should be preserved because parent incident is genuine.",
        )
        db.add_all([genuine_2, mismatched_disp, mismatched_event])
        db.commit()

    # Reject unconfirmed reset
    unconfirmed = client.post("/api/demo/reset", json={"confirm": False})
    assert unconfirmed.status_code == 400

    # Execute confirmed reset
    reset_res = client.post("/api/demo/reset", json={"confirm": True})
    assert reset_res.status_code == 200
    summary = reset_res.json()
    assert summary["status"] == "reset_complete"
    assert summary["deleted_simulated_incidents"] == 1
    assert summary["deleted_simulated_dispatches"] == 1
    assert summary["deleted_simulated_events"] == 1
    assert summary["preserved_incidents"] == 2
    assert summary["preserved_dispatches"] == 2
    assert summary["facilities_count"] >= 5

    # Verify simulated items are gone
    assert client.get(f"/api/incidents/{sim_inc_id}").status_code == 404
    assert client.get(f"/api/dispatches/{sim_disp_id}").status_code == 404

    # Verify genuine incident, dispatch, and full 2-stage audit history remain completely intact
    kept_real_inc = client.get(f"/api/incidents/{real_inc_id}")
    assert kept_real_inc.status_code == 200
    kept_real_disp = client.get(f"/api/dispatches/{real_disp_id}")
    assert kept_real_disp.status_code == 200
    assert kept_real_disp.json()["current_stage"] == "Triage"
    assert len(kept_real_disp.json()["events"]) == 2
    assert client.get("/api/dispatches/SOS-2026-999").status_code == 200
