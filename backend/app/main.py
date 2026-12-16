from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routes import auth, demo, dispatch, facilities, incidents, triage
from app.core.config import resolve_signing_secret, settings
from app.database.connection import SessionLocal, engine
from app.database.migrations import ensure_database_schema
from app.services.facility_service import seed_facilities_if_empty


def init_database() -> None:
    resolve_signing_secret(settings)
    ensure_database_schema(engine)
    with SessionLocal() as db:
        seed_facilities_if_empty(db)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "RoadSOS Emergency Coordination Backend — SQLAlchemy/SQLite persistence, "
        "explainable priority assessment, sample facility recommendations, and OSRM road routing."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Health"])
def health_check():
    db_ok = True
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "service": settings.app_name,
        "version": settings.app_version,
        "simulation_notice": "Dispatches and directory availability in this prototype are simulated.",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


app.include_router(auth.router)
app.include_router(incidents.router)
app.include_router(triage.router)
app.include_router(facilities.router)
app.include_router(dispatch.router)
app.include_router(demo.router)
