# RoadWatch-FSD — RoadSOS: Intelligent Accident-to-Care Coordination Platform

**IIT Madras Road Safety Innovation Challenge & Hackathon 2027** — *Theme: Emergency Care that Saves Crash Victims* | **Team:** RoadPulse (Solo: Guru Basker, Amrita Vishwa Vidyapeetham, Coimbatore)

RoadWatch-FSD is a full-stack road safety monitoring and **Accident-to-Care Coordination** prototype built with **React 19 + Vite + Tailwind CSS** and **Python FastAPI + SQLAlchemy + SQLite**, integrating **OpenStreetMap / OSRM** road-routing estimates and role-based **Operator & Command Authentication**.

> **Prototype & Simulation Safety Notice:** This software-only prototype is built for coordination workflow evaluation and hackathon demonstration. Facility bed/unit capacity defaults strictly to `Unknown` (no invented hospital availability), dispatch coordination is **simulated** without contacting real `108` / `100` / `112` emergency services or live ambulance GPS feeds, triage scoring is deterministic rule-based decision support (not a medical diagnosis), and public OSRM estimates exclude live traffic and weather.

---

## 1. Road Safety Problem & Proposed Solution

### Problem Statement
During post-crash emergencies, critical response minutes are lost due to unstructured citizen reports, unprioritized incident queues, unclear hospital capability matching, fragmented handoffs between dispatch stages, and lack of verifiable audit trails—while naive prototypes often expose citizen phone numbers publicly or leave dispatch controls unprotected.

### Proposed Solution & Key Innovations
RoadWatch-FSD bridges civic road monitoring with **RoadSOS**, an authenticated accident-to-care workflow:
1. **Open Citizen Intake, Protected Dispatch:** Citizens report accidents without creating an account (`POST /api/incidents`), while triage recalculation, dispatch creation, stage progression, and audit history require authenticated `operator` or `admin` sessions.
2. **Explainable Deterministic Triage:** Computes transparent point-based priority (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) with factor breakdowns, mandatory human review flag, and explicit non-clinical disclaimer.
3. **Honest Facility & OSRM Routing:** Ranks 8 seeded Bengaluru sample care facilities with OSRM road travel estimates and polyline routes, automatically switching to an explicitly labeled straight-line reference fallback when OSRM is unreachable.
4. **Human-Confirmed Seven-Stage Dispatch & Audit Trail:** Prevents duplicate active dispatches (`409 Conflict`), enforces sequential progression (`SOS Triggered -> Triage -> Responder Assigned -> En Route -> On Scene -> Hospital Handover -> Resolved`), and attributes every action server-side from the authenticated JWT operator.
5. **Privacy & Safety Safeguards:** Strips `reporter_contact` from all unauthenticated incident responses, returns masked contact metadata (`******0000`) only to authenticated operators/admins, and isolates simulated demo resets (`is_simulated=true`) behind `admin` role + `ENABLE_DEMO_RESET=true`.

---

## 2. System Architecture & Workflow

```mermaid
flowchart LR
  Citizen["Citizen Reporter (Unauthenticated)"] -->|"POST /api/incidents"| IncidentsAPI["FastAPI Incidents API"]
  IncidentsAPI -->|"Auto-Triage + Strip PII on Public Out"| DB[("SQLite / SQLAlchemy")]
  Citizen -->|"GET /api/facilities/nearby & /api/routes/estimate"| OSRM["Public OSRM / Fallback"]
  Operator["Duty Operator / Admin (Bearer JWT)"] -->|"POST /api/auth/login (Argon2id + Rate Limit)"| AuthAPI["FastAPI Auth & Session API"]
  AuthAPI -->|"HS256 JWT + DB Session"| DB
  Operator -->|"POST /api/triage/{id} & /api/dispatches*"| DispatchAPI["Protected Triage & Dispatch APIs"]
  DispatchAPI -->|"Server-Attributed ConfirmedBy + 7 Stages"| DB
  Admin["Command Admin"] -->|"POST /api/demo/reset (ENABLE_DEMO_RESET=true)"| DemoAPI["Simulated-Only Demo Reset"]
  DemoAPI -->|"Deletes is_simulated=true only"| DB
```

---

## 3. Verified Features & Application Pages

| Module / Route | Status | Key Capabilities |
| --- | --- | --- |
| **Emergency Coordination Hub** (`/roadsos`) | Implemented & verified | Public accident intake (`AccidentReportForm`), operator/admin sign-in (`OperatorLoginCard`), explainable triage (`TriageResult`), sample facility ranking (`FacilityRecommendations`), OSRM Leaflet map (`RouteDetails`), 7-stage dispatch & SQLite audit trail (`DispatchTimeline`), and admin-gated demo reset. |
| **Dashboard Overview** (`/`) | Implemented & verified | Safety analytics (`recharts`), live activity & alert feeds (12 activities / 8 alerts rendered while retaining complete state), and SQLite/RoadSOS coordination metrics. |
| **Live Road Map** (`/live-map`) | Implemented & verified | Interactive command map with severity/status filters, incident panel, Leaflet OSM emergency overlay, and one-click escalation to `/roadsos`. |
| **My Reports & Complaints** (`/my-reports`) | Implemented & verified | Complaint tracking table, search/status filters, CSV export, linked backend dispatch IDs, and stage event history. |
| **Budget Transparency** (`/budget`) | Implemented (demo dataset) | Civic infrastructure budget metrics and contractor accountability table using sample mock datasets. |
| **RoadWatch AI** (`/roadwatch-ai`) | Implemented (rule-based demo) | Deterministic keyword-assisted road issue intake and transparency notice. |

### Technology Stack
- **Frontend:** React 19, Vite 8, Tailwind CSS 4, React Router 7, Framer Motion, Recharts, Leaflet + OpenStreetMap
- **Backend:** Python, FastAPI, SQLAlchemy 2, SQLite (PostgreSQL-ready connection helper), Pydantic Settings, PyJWT (`HS256`), `pwdlib` (`Argon2id`), `httpx`
- **Automated Testing & CI:** Node.js built-in test runner (`node --test`), Pytest (`backend/tests/`), GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))

### Project Directory Structure

```text
RoadWatch-FSD/
├── .github/workflows/ci.yml       # GitHub Actions CI workflow
├── backend/
│   ├── app/
│   │   ├── api/routes/            # auth, incidents, triage, facilities, dispatch, demo
│   │   ├── core/                  # config, security (JWT/Argon2id), rate_limit
│   │   ├── database/              # SQLAlchemy models, connection, migrations
│   │   ├── schemas/               # Pydantic v2 request/response contracts
│   │   ├── seed/facilities.json   # 8 seeded Bengaluru sample facilities
│   │   └── services/              # triage_service, routing_service, dispatch_service, demo_service
│   ├── tests/                     # Pytest suite (31 tests)
│   ├── .env.example
│   └── requirements.txt
├── src/
│   ├── api/                       # Centralized fetch client & API modules
│   ├── components/                # Emergency workflow, auth, dashboard, map UI
│   ├── context/                   # AuthContext, RoadWatchContext, pure domain logic
│   ├── hooks/useEmergencyData.js  # Backend/offline state synchronization
│   └── pages/                     # Dashboard, LiveRoadMap, MyReports, Budget, RoadWatchAI, RoadSoS
├── tests/                         # Node.js test suite (30 tests)
├── .env.example
├── package.json
└── README.md
```

---

## 4. API Overview

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Backend health, DB connectivity check, simulation notice |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Verify operator credentials and issue short-lived HS256 JWT + DB session |
| `POST` | `/api/auth/logout` | Operator / Admin | Revoke only the caller's current session (`sid`) |
| `GET` | `/api/auth/me` | Operator / Admin | Restore current authenticated operator profile |
| `POST` | `/api/incidents` | Public / Optional Operator | Submit incident + compute triage (omits `reporter_contact` for public callers; fails closed `401` on malformed `Authorization` headers) |
| `GET` | `/api/incidents`, `/api/incidents/{id}` | Public / Optional Operator | List or inspect incidents (masked contact only for valid operator/admin) |
| `GET` | `/api/facilities/nearby` | Public | Rank sample facilities (`availability_status: "Unknown"`) |
| `GET` | `/api/routes/estimate` | Public | OSRM driving route GeoJSON + km/min estimate with explicit fallback |
| `POST` | `/api/triage/{id}` | Operator / Admin | Re-run deterministic priority assessment |
| `POST` | `/api/dispatches` | Operator / Admin | Create human-confirmed dispatch (`409` on duplicate active dispatch; server-derived `confirmed_by`) |
| `GET` | `/api/dispatches`, `/api/dispatches/{id}`, `/api/dispatches/{id}/history` | Operator / Admin | Retrieve dispatches and `DispatchEventModel` audit history |
| `PATCH` | `/api/dispatches/{id}/stage` | Operator / Admin | Advance sequentially across the 7 dispatch stages |
| `POST` | `/api/demo/reset` | Admin + `ENABLE_DEMO_RESET=true` | Delete only verified `is_simulated=true` incidents/dispatches/events (`confirm=true` required) |

---

## 5. Local Setup & Judge-Reproduction Guide

> **Prerequisites:** Node.js 22+ (with `npm`) and Python 3.11+ (with `pip`).

### Step 1 — Clone & Install Dependencies

```bash
git clone https://github.com/gurubaskar6699-debug/RoadWatch-FSD.git
cd RoadWatch-FSD
git switch feature/roadsos-emergency-upgrade

# Frontend dependencies
npm install

# Backend dependencies
pip install -r backend/requirements.txt
```

### Step 2 — Configure Environment Variables

Optional `.env` files can be copied from the provided templates:

- Frontend template: [`.env.example`](.env.example) (`VITE_API_BASE_URL=http://127.0.0.1:8000`)
- Backend template: [`backend/.env.example`](backend/.env.example)

Key backend environment variables (`backend/app/core/config.py`):

| Variable | Default | Description |
| --- | --- | --- |
| `APP_ENV` | `development` | Set to `production` to enforce strict `AUTH_SECRET_KEY` startup validation |
| `DATABASE_URL` | `sqlite:///./roadsos.db` | SQLAlchemy database URL (point to a separate demo `.db` file for isolated evaluation) |
| `AUTH_SECRET_KEY` | *(ephemeral in dev)* | **Required in production** (`>= 32` chars, non-placeholder); ephemeral CSPRNG key generated per process in non-production |
| `AUTH_TOKEN_TTL_MINUTES` | `30` | JWT lifetime in minutes (`1`–`1440`) |
| `AUTH_TOKEN_ISSUER` | `roadsos-api` | Expected JWT `iss` claim |
| `AUTH_TOKEN_AUDIENCE` | `roadsos-operator-ui` | Expected JWT `aud` claim |
| `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` | `5` | Max consecutive failed logins per `(client_ip, normalized_username)` |
| `LOGIN_RATE_LIMIT_WINDOW_SECONDS` | `900` | Sliding window duration in seconds (15 minutes) |
| `LOGIN_IP_RATE_LIMIT_MAX_ATTEMPTS` | `20` | Max consecutive failed logins per `client_ip` across usernames |
| `LOGIN_IP_RATE_LIMIT_WINDOW_SECONDS` | `900` | IP-level sliding window duration in seconds |
| `ENABLE_DEMO_RESET` | `false` | Must be `true` to enable `POST /api/demo/reset` for `admin` users |
| `OSRM_BASE_URL` | `https://router.project-osrm.org` | Public OSRM routing endpoint |
| `OSRM_TIMEOUT_SECONDS` | `5.0` | HTTP timeout for OSRM requests |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated allowed frontend origins |

### Step 3 — Initialize an Isolated Demo SQLite Database & Provision Accounts

No default operator or admin credentials are shipped in the repository. To evaluate operator/admin workflows safely without touching `backend/roadsos.db`, set `DATABASE_URL` to a separate SQLite file, run schema initialization + migrations (`ensure_database_schema`), seed sample facilities (`seed_facilities_if_empty`), and create local demo accounts via `create_operator_user` (using `getpass` so passwords are not stored in files or shell history):

**PowerShell (Windows):**
```powershell
$env:DATABASE_URL = "sqlite:///./judge_demo.db"
$env:ENABLE_DEMO_RESET = "true"   # optional: only if testing admin demo reset
cd backend
python -c "
import getpass
from app.database.connection import engine, SessionLocal
from app.database.migrations import ensure_database_schema
from app.services.facility_service import seed_facilities_if_empty
from app.services.auth_service import create_operator_user

ensure_database_schema(engine)
with SessionLocal() as db:
    seed_facilities_if_empty(db)
    op_pw = getpass.getpass('Enter password for judge_operator (min 8 chars): ')
    create_operator_user(db, username='judge_operator', display_name='Judge Operator', password=op_pw, role='operator')
    adm_pw = getpass.getpass('Enter password for judge_admin (min 8 chars): ')
    create_operator_user(db, username='judge_admin', display_name='Judge Admin', password=adm_pw, role='admin')
print('Demo database initialized and accounts created.')
"
```

*(Note: FastAPI lifespan startup also runs `resolve_signing_secret(settings)`, `ensure_database_schema(engine)`, and `seed_facilities_if_empty(db)` idempotently using SQLite `BEGIN IMMEDIATE` serialization.)*

### Step 4 — Start Backend & Frontend

**Terminal 1 — Backend (from `backend/` with the same `DATABASE_URL`):**
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — Frontend (from repository root):**
```bash
npm run dev
```

Open `http://localhost:5173/`.

### Step 5 — Judge Walkthrough (Citizen Intake -> Operator Dispatch)

1. **Public Citizen Reporting (No Login):** Visit `/roadsos`, confirm the hub reads `Backend-persisted (SQLite)`, submit a simulated incident in `AccidentReportForm`, and verify deterministic triage, sample facility ranking, and OSRM route appear while `Re-run Triage` and Dispatch controls remain locked.
2. **Operator Sign-In & Refresh Persistence:** Sign in via `Operator & Command Sign-In` using `judge_operator`, refresh the browser (`F5`), and confirm session restoration via `GET /api/auth/me` and the Navbar operator badge.
3. **Seven-Stage Dispatch & Audit Trail:** Re-run triage, confirm the read-only `Authenticated Operator (Server-Attributed)` identity, check human confirmation, initiate dispatch, and advance through all 7 stages (`SOS Triggered` -> `Resolved`) while inspecting persistent SQLite audit events.
4. **Role & Reset Safeguards:** As `judge_operator`, verify `Reset Local Simulator` shows `Backend SQLite Reset Restricted` (`Insufficient permissions`). Sign out, sign in as `judge_admin` (when `ENABLE_DEMO_RESET=true`), and verify `Reset Demo Data (Admin)` removes simulated records while preserving genuine incidents.

---

## 6. Automated Tests & Production Build

```bash
# Frontend unit & integration tests (Node.js built-in test runner)
npm test

# Frontend production build (Vite)
npm run build

# Backend service, auth, migration & API tests (Pytest)
python -m pytest -v backend/tests
```

**Latest Verified Results (on `feature/roadsos-emergency-upgrade`):**
- **Frontend (`npm test`):** `30 / 30` tests passed (`8` suites, `0` failed).
- **Frontend Production Build (`npm run build`):** Passed (`2,758` modules transformed; `dist/` generated).
- **Backend (`python -m pytest -v backend/tests`):** `31 / 31` tests passed.

---

## 7. Security & Privacy Architecture

- **Password Security:** Argon2id hashing (`pwdlib`) with constant-time dummy-hash verification (`_DUMMY_PASSWORD_HASH`) so unknown usernames, wrong passwords, and inactive accounts return identical generic `401` responses.
- **JWT & Session Revocation:** HS256-only signature validation (`ALLOWED_JWT_ALGORITHMS = ["HS256"]`) requiring `sub`, `role`, `sid`, `ver`, `iss`, `aud`, `iat`, and `exp`. Every authenticated request checks `OperatorSessionModel` in the database so `POST /api/auth/logout` revokes that specific browser session immediately, and inactive accounts fail with `403`.
- **Fail-Closed Optional Auth & PII Protection:** Public endpoints omit `reporter_contact` (`null`). Valid `operator`/`admin` callers receive masked contact metadata only (`******0000`). Malformed or unsupported `Authorization` headers (`Basic`, empty `Bearer`, tampered tokens) fail closed with `401` + `WWW-Authenticate: Bearer`.
- **Role-Based Access Control & Server Attribution:** Triage and dispatch routes enforce `require_role("operator", "admin")`, and `confirmed_by` / audit notes are derived strictly from the authenticated JWT operator. `POST /api/demo/reset` enforces `require_role("admin")`, `ENABLE_DEMO_RESET=true` (defaults `false`), and `confirm=true`, deleting only records linked to verified `is_simulated=true` incidents.
- **Login Rate Limiting:** `LoginRateLimiter` enforces `5` failures per 15 minutes per `(client_ip, normalized_username)` and `20` failures per 15 minutes per `client_ip` using `OrderedDict` unblocked-LRU eviction (active blocked buckets are never evicted; capacity exhaustion fails closed with `429` + `Retry-After`).
- **Frontend Token Storage & Limitations:** Tokens are stored in tab-scoped `sessionStorage` (`roadsos_operator_token`) rather than `localStorage` and cleared on logout/`401`/inactive `403`. Like any browser JS storage, `sessionStorage` remains readable if an XSS vulnerability exists; production deployments requiring cookie-level isolation should add `HttpOnly`, `Secure`, `SameSite` cookie endpoints with CSRF protection.
- **Production Secrets:** Setting `APP_ENV=production` refuses startup if `AUTH_SECRET_KEY` is missing, blank, `< 32` characters, or a known placeholder.

---

## 8. Honest Prototype Limitations & Future Scope

### Current Limitations
- **Simulated Dispatch & Sample Directory:** No live `108` / `100` / `112` telemetry, ambulance dispatch APIs, or hospital bed feeds are connected (`availability_status: "Unknown"`).
- **Non-Clinical Triage:** Point scoring is rule-based decision support only and requires mandatory human operator review.
- **Public OSRM & OSM Dependencies:** Public routing excludes real-time traffic/closures and depends on `router.project-osrm.org` reachability.
- **Process-Local Rate Limiter & Peer IP:** `LoginRateLimiter` is in-memory per Python worker process (not shared across `uvicorn --workers N` or restarts) and ignores `X-Forwarded-For` because no trusted-proxy list is configured.
- **Single-Node SQLite:** Intended for local/hackathon evaluation; concurrent multi-instance production workloads should configure PostgreSQL via `DATABASE_URL` and Redis-backed rate limiting.

### Future Scope (Real-World Integration Requirements)
1. **Verified Hospital & EMS Feeds:** Integrate authenticated state/district hospital capacity APIs and CAD/ambulance AVL telemetry.
2. **Distributed Auth & Rate Limiting:** Move `LoginRateLimiter` to Redis, add trusted-proxy IP extraction, and optionally adopt `HttpOnly` cookie + CSRF session transport.
3. **Database & Observability:** Deploy behind PostgreSQL, structured JSON audit logging, and automated secret rotation.

---

## 9. Demo Video, Team Information & References

- **Demo Video:** *[Placeholder — link to be added after final 2-minute walkthrough recording (`RoadSOS_Final_Demo.mp4`)]*
- **Team:** Team RoadPulse (Solo Participant)
- **Participant:** Guru Basker
- **Institution:** Amrita Vishwa Vidyapeetham, Coimbatore
- **Hackathon:** IIT Madras Road Safety Innovation Challenge & Hackathon 2027 (Theme: *Emergency Care that Saves Crash Victims*)

### References
1. Ministry of Road Transport and Highways (MoRTH), *Road Accidents in India 2024* — [Official PDF](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%20-%202024.pdf)
2. World Health Organization (WHO), *Road traffic injuries* fact sheet
3. Press Information Bureau (PIB), *PM RAHAT* announcement (14 February 2026)
