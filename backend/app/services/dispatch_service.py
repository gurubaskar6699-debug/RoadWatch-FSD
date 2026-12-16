from datetime import datetime, timezone
import re
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.database.models import (
    DispatchEventModel,
    DispatchModel,
    FacilityModel,
    IncidentModel,
    OperatorUserModel,
)
from app.schemas.dispatch import DISPATCH_STAGES, DispatchCreate, DispatchStageUpdate


def generate_dispatch_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    pattern = re.compile(rf"^SOS-{year}-(\d+)$")
    existing_ids = [row[0] for row in db.query(DispatchModel.id).all()]
    existing_set = set(existing_ids)

    max_seq = 0
    for item_id in existing_ids:
        match = pattern.match(item_id)
        if match:
            max_seq = max(max_seq, int(match.group(1)))

    seq = max_seq + 1
    candidate = f"SOS-{year}-{seq:03d}"
    while candidate in existing_set:
        seq += 1
        candidate = f"SOS-{year}-{seq:03d}"
    return candidate


def _format_operator_attribution(operator: OperatorUserModel) -> str:
    label = f"{operator.display_name} (@{operator.username})".strip()
    return label[:120]


def create_dispatch(
    db: Session,
    payload: DispatchCreate,
    current_operator: OperatorUserModel | None = None,
) -> DispatchModel:
    if current_operator is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated operator is required to confirm dispatch.",
        )

    if not payload.human_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Human operator confirmation (human_confirmed=true) is required before initiating dispatch.",
        )

    incident = db.get(IncidentModel, payload.incident_id)
    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{payload.incident_id}' not found.",
        )

    if payload.facility_id is not None:
        facility = db.get(FacilityModel, payload.facility_id)
        if facility is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Facility '{payload.facility_id}' not found.",
            )

    existing_active = (
        db.query(DispatchModel)
        .filter(
            DispatchModel.incident_id == payload.incident_id,
            DispatchModel.status != "resolved",
        )
        .first()
    )
    if existing_active is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate dispatch prevented: active dispatch '{existing_active.id}' already exists for incident '{payload.incident_id}'.",
        )

    dispatch_id = generate_dispatch_id(db)
    initial_stage = DISPATCH_STAGES[0]
    derived_is_simulated = bool(incident.is_simulated)
    operator_attribution = _format_operator_attribution(current_operator)
    note = (
        f"[{operator_attribution}] {payload.event_note.strip()}"
        if payload.event_note and payload.event_note.strip()
        else (
            f"Simulated dispatch initiated with human confirmation by {operator_attribution}."
            if derived_is_simulated
            else f"Prototype dispatch coordination initiated with human confirmation by {operator_attribution}."
        )
    )

    dispatch = DispatchModel(
        id=dispatch_id,
        incident_id=incident.id,
        facility_id=payload.facility_id,
        current_stage=initial_stage,
        current_stage_index=0,
        status="active",
        is_simulated=derived_is_simulated,
        human_confirmed=payload.human_confirmed,
        confirmed_by=operator_attribution,
        estimated_distance_km=payload.estimated_distance_km,
        estimated_duration_min=payload.estimated_duration_min,
        route_source=payload.route_source,
    )
    initial_event = DispatchEventModel(
        dispatch_id=dispatch_id,
        stage=initial_stage,
        event_note=note,
    )

    if incident.status != "resolved":
        incident.status = "escalated"

    db.add(dispatch)
    db.add(initial_event)
    db.commit()
    return get_dispatch_or_404(db, dispatch_id)


def get_dispatch_or_404(db: Session, dispatch_id: str) -> DispatchModel:
    dispatch = (
        db.query(DispatchModel)
        .options(selectinload(DispatchModel.events))
        .filter(DispatchModel.id == dispatch_id)
        .first()
    )
    if dispatch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Dispatch '{dispatch_id}' not found.",
        )
    return dispatch


def list_dispatches(db: Session) -> list[DispatchModel]:
    return (
        db.query(DispatchModel)
        .options(selectinload(DispatchModel.events))
        .order_by(DispatchModel.created_at.desc())
        .all()
    )


def advance_dispatch_stage(
    db: Session,
    dispatch_id: str,
    payload: DispatchStageUpdate | None = None,
    current_operator: OperatorUserModel | None = None,
) -> DispatchModel:
    if current_operator is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated operator is required to advance dispatch stage.",
        )

    dispatch = get_dispatch_or_404(db, dispatch_id)

    if dispatch.status == "resolved" or dispatch.current_stage_index >= len(DISPATCH_STAGES) - 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Dispatch '{dispatch_id}' is already Resolved and cannot advance further.",
        )

    next_index = dispatch.current_stage_index + 1
    expected_stage = DISPATCH_STAGES[next_index]

    if payload and payload.next_stage and payload.next_stage.strip() != expected_stage:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid stage transition: expected next stage '{expected_stage}', received '{payload.next_stage}'.",
        )

    is_resolved = next_index == len(DISPATCH_STAGES) - 1
    dispatch.current_stage_index = next_index
    dispatch.current_stage = expected_stage
    dispatch.status = "resolved" if is_resolved else "active"

    operator_attribution = _format_operator_attribution(current_operator)
    note = (
        f"[{operator_attribution}] {payload.event_note.strip()}"
        if payload and payload.event_note and payload.event_note.strip()
        else f"Stage '{expected_stage}' recorded by {operator_attribution} in RoadSOS workflow."
    )
    db.add(
        DispatchEventModel(
            dispatch_id=dispatch.id,
            stage=expected_stage,
            event_note=note,
        )
    )

    incident = db.get(IncidentModel, dispatch.incident_id)
    if incident is not None:
        if is_resolved:
            incident.status = "resolved"
        elif next_index >= 2:
            incident.status = "dispatched"
        else:
            incident.status = "escalated"

    db.commit()
    return get_dispatch_or_404(db, dispatch_id)


def get_dispatch_history(db: Session, dispatch_id: str) -> list[DispatchEventModel]:
    dispatch = get_dispatch_or_404(db, dispatch_id)
    return list(dispatch.events)
