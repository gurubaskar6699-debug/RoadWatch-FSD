from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_optional_operator
from app.database.connection import get_db
from app.database.models import OperatorUserModel
from app.schemas.incident import IncidentCreate, IncidentOut, serialize_incident_for_viewer
from app.services.incident_service import create_incident, get_incident_or_404, list_incidents


router = APIRouter(prefix="/api/incidents", tags=["Incidents"])


@router.post("", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def api_create_incident(
    payload: IncidentCreate,
    db: Session = Depends(get_db),
    current_operator: OperatorUserModel | None = Depends(get_optional_operator),
):
    incident = create_incident(db, payload)
    return serialize_incident_for_viewer(
        incident,
        include_masked_contact=current_operator is not None,
    )


@router.get("", response_model=list[IncidentOut])
def api_list_incidents(
    db: Session = Depends(get_db),
    current_operator: OperatorUserModel | None = Depends(get_optional_operator),
):
    incidents = list_incidents(db)
    include_masked = current_operator is not None
    return [serialize_incident_for_viewer(inc, include_masked_contact=include_masked) for inc in incidents]


@router.get("/{incident_id}", response_model=IncidentOut)
def api_get_incident(
    incident_id: str,
    db: Session = Depends(get_db),
    current_operator: OperatorUserModel | None = Depends(get_optional_operator),
):
    incident = get_incident_or_404(db, incident_id)
    return serialize_incident_for_viewer(
        incident,
        include_masked_contact=current_operator is not None,
    )
