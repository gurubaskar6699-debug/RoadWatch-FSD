# RoadWatch-FSD — RoadSOS: Intelligent Accident-to-Care Coordination Platform

**IIT Madras Road Safety Innovation Challenge & Hackathon 2027 Upgrade**

RoadWatch-FSD is a full-stack road safety, civic infrastructure intelligence, and **Accident-to-Care Coordination** prototype combining a **React 19 + Vite** web application with a **Python FastAPI + SQLAlchemy + SQLite** backend and **OpenStreetMap / OSRM** road-routing integration.

> **Prototype & Simulation Safety Notice**: This software-only prototype is intended for coordination workflow demonstration and hackathon evaluation. Facility capacity/bed availability defaults strictly to `Unknown`, dispatch workflows simulate coordination without contacting real emergency services (`108`/`100`/`112`), priority scoring is rule-based decision support (not clinical triage), and public OSRM routing excludes live traffic.

---

## Key Features Preserved & Upgraded

- **Emergency Coordination Hub (`/roadsos`)**:
  - **Structured Accident Intake (`AccidentReportForm`)**: Category, latitude/longitude (validated), corridor presets, description, people involved, reported injury severity, road blockage, immediate hazards, optional callback contact, and simulation flag.
  - **Explainable Priority Engine (`TriageResult`)**: Deterministic point-based priority assessment (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) returning explicit decision reasons, weighted factors, timestamps, mandatory human review flag, and non-clinical disclaimer.
  - **Nearby Care Facility Recommendations (`FacilityRecommendations`)**: Ranks sample facilities (`trauma_hospital`, `hospital`, `emergency_care`) using OSRM road travel estimates when reachable, preserving `availability_status: "Unknown"` without inventing bed availability.
  - **OpenStreetMap + OSRM Road Routing (`RouteDetails`)**: Leaflet OSM interactive map showing incident markers, facility markers, and OSRM road polyline/duration, with an honest dashed straight-line reference fallback whenever the routing provider is unreachable.
  - **Human-Confirmed Seven-Stage Dispatch (`DispatchTimeline`)**: Mandatory human confirmation checkbox/operator identifier, duplicate active dispatch prevention (`409 Conflict`), atomic SQLite stage progression (`SOS Triggered -> Triage -> Responder Assigned -> En Route -> On Scene -> Hospital Handover -> Resolved`), and persistent `DispatchEvent` audit history.
  - **Preserved Demo Safeguards**: Existing LocalStorage demonstration fallback, `Run Emergency Simulation (Demo)`, and `Reset Demo Data` (preserving user-created records).
- **Dashboard Overview (`/`)**: Preserved safety charts + live activity/alert feeds (12 activities / 8 alerts displayed, complete state retained) plus RoadSOS emergency metrics distinguishing backend records from simulated estimates.
- **Live Road Map (`/live-map`)**: Preserved vector command map, filters, and incident panel + integrated OpenStreetMap Accident, Care Facility, and Recommended Route overlay.
- **My Reports & Complaints (`/my-reports`)**: Preserved citizen complaint table, CSV export, and stage auditing + accident category, priority, coordinates, linked dispatch ID, and dispatch history.
- **RoadWatch AI Assistant (`/roadwatch-ai`)**: Preserved interface with explicit transparency disclosure noting deterministic rule-based demonstration behavior.
- **Budget Transparency (`/budget`)**: Preserved contractor accountability and financial analytics.

---

## Architecture

### Frontend (`src/`)
- `src/api/` — Fetch client (`client.js`) and typed API wrappers (`incidents.js`, `facilities.js`, `dispatch.js`) surfacing explicit backend errors without silent failure masking.
- `src/hooks/useEmergencyData.js` — React state synchronization for backend health, incidents, triage, nearby facilities, OSRM routes, dispatches, and audit logs.
- `src/components/emergency/` — `AccidentReportForm.jsx`, `TriageResult.jsx`, `FacilityRecommendations.jsx`, `RouteDetails.jsx`, `DispatchTimeline.jsx`.
- `src/context/` — `RoadWatchContext.jsx` & `roadWatchLogic.js` preserved for cross-page state and LocalStorage demonstration fallback.

### Backend (`backend/`)
```text
backend/
  app/
    main.py                 # FastAPI app, CORS, startup seed, GET /api/health
    core/config.py          # Settings via Pydantic BaseSettings (.env support)
    database/
      connection.py         # SQLAlchemy engine & session factory (SQLite / PostgreSQL-ready)
      models.py             # IncidentModel, FacilityModel, DispatchModel, DispatchEventModel
    schemas/                # Pydantic validation schemas
    api/routes/             # incidents.py, triage.py, facilities.py, dispatch.py
    services/               # incident_service, triage_service, facility_service, routing_service, dispatch_service
    seed/facilities.json    # Sample Bengaluru care facilities (availability = "Unknown")
  tests/                    # Pytest API & service unit/integration test suite
  requirements.txt
  .env.example
```

### API Endpoints
- `GET /api/health` — Backend health, SQLite connectivity check, and simulation notice
- `POST /api/incidents` — Create incident and automatically compute explainable triage
- `GET /api/incidents` & `GET /api/incidents/{id}` — List and fetch persisted incidents
- `POST /api/triage/{id}` — Re-run deterministic priority assessment
- `GET /api/facilities/nearby` — Query ranked sample facilities using OSRM matrix/fallback
- `GET /api/routes/estimate` — OSRM driving route geometry, km, and minutes with explicit fallback
- `POST /api/dispatches` — Initiate human-confirmed dispatch (`409` on duplicate active dispatch)
- `GET /api/dispatches`, `GET /api/dispatches/{id}` — Retrieve dispatches with event timeline
- `PATCH /api/dispatches/{id}/stage` — Advance across the 7 lifecycle stages with validation
- `GET /api/dispatches/{id}/history` — Retrieve timestamped `DispatchEvent` audit log

---

## Local Setup & Verification

### 1. Backend (FastAPI + SQLite)
```bash
cd backend
pip install -r requirements.txt
copy .env.example .env   # optional; defaults use local roadsos.db
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
npm install
copy .env.example .env   # optional; defaults to http://127.0.0.1:8000
npm run dev
```

### 3. Tests & Production Build
```bash
# Frontend domain logic tests (Node.js built-in test runner)
npm test

# Frontend production build (Vite)
npm run build

# Backend service & API tests (Pytest)
python -m pytest -v backend/tests
```

## Public Service Limitations
- **OSRM Public Demo Server (`router.project-osrm.org`)**: Best-effort community routing API with no live traffic data, subject to rate limits or downtime. Whenever unavailable, RoadSOS reports `route_status: "fallback_routing_unavailable"` and displays straight-line reference distances with an explicit warning rather than misrepresenting straight-line distance as a road route.
- **OpenStreetMap Tiles**: Standard OSM tiles are subject to tile usage policy limits in high-volume production deployments.
- **Hospital Capacity**: Real-time ambulance telemetry and live hospital bed APIs are out of scope; facility records are sample datasets marked `availability_status: "Unknown"`.
