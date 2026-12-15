from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.incident import IncidentCreate, IncidentOut
from app.services.incident_service import create_incident, get_incident_or_404, list_incidents


router = APIRouter(prefix="/api/incidents", tags=["Incidents"])


@router.post("", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def api_create_incident(payload: IncidentCreate, db: Session = Depends(get_db)):
    return create_incident(db, payload)


@router.get("", response_model=list[IncidentOut])
def api_list_incidents(db: Session = Depends(get_db)):
    return list_incidents(db)


@router.get("/{incident_id}", response_model=IncidentOut)
def api_get_incident(incident_id: str, db: Session = Depends(get_db)):
    return get_incident_or_404(db, incident_id)
