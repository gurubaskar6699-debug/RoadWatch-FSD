from datetime import datetime, timezone
import uuid
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.database.models import IncidentModel
from app.schemas.incident import IncidentCreate, TriageResultSchema
from app.services.triage_service import assess_incident_priority


def generate_incident_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(10):
        candidate = f"INC-{year}-{uuid.uuid4().hex[:6].upper()}"
        if db.get(IncidentModel, candidate) is None:
            return candidate
    return f"INC-{year}-{uuid.uuid4().hex[:10].upper()}"


def create_incident(db: Session, payload: IncidentCreate) -> IncidentModel:
    if payload.id:
        incident_id = payload.id.strip()
        if db.get(IncidentModel, incident_id) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Incident '{incident_id}' already exists in backend storage.",
            )
    else:
        incident_id = generate_incident_id(db)

    incident = IncidentModel(
        id=incident_id,
        incident_type=payload.incident_type,
        latitude=payload.latitude,
        longitude=payload.longitude,
        location_label=payload.location_label,
        description=payload.description,
        reported_injury_severity=payload.reported_injury_severity,
        people_involved=payload.people_involved,
        road_blockage=payload.road_blockage,
        immediate_hazards=payload.immediate_hazards,
        reporter_contact=payload.reporter_contact,
        priority=None,
        triage_assessment=None,
        status="reported",
        is_simulated=payload.is_simulated,
    )

    if payload.auto_assess_priority:
        assessment = assess_incident_priority(incident)
        incident.priority = assessment.priority_level
        incident.triage_assessment = assessment.model_dump(mode="json")
        incident.status = "triaged"

    db.add(incident)
    db.commit()
    db.refresh(incident)
    return incident


def list_incidents(db: Session) -> list[IncidentModel]:
    return db.query(IncidentModel).order_by(IncidentModel.created_at.desc()).all()


def get_incident_or_404(db: Session, incident_id: str) -> IncidentModel:
    incident = db.get(IncidentModel, incident_id)
    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )
    return incident


def run_triage_for_incident(db: Session, incident_id: str) -> TriageResultSchema:
    incident = get_incident_or_404(db, incident_id)
    assessment = assess_incident_priority(incident)
    incident.priority = assessment.priority_level
    incident.triage_assessment = assessment.model_dump(mode="json")
    if incident.status == "reported":
        incident.status = "triaged"
    db.commit()
    db.refresh(incident)
    return assessment
