from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.incident import TriageResultSchema
from app.services.incident_service import run_triage_for_incident


router = APIRouter(prefix="/api/triage", tags=["Triage"])


@router.post("/{incident_id}", response_model=TriageResultSchema)
def api_run_triage(incident_id: str, db: Session = Depends(get_db)):
    return run_triage_for_incident(db, incident_id)
