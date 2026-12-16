from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.models import DispatchEventModel, DispatchModel, FacilityModel, IncidentModel
from app.services.facility_service import seed_facilities_if_empty


def reset_simulated_demo_data(
    db: Session,
    confirm: bool,
    *,
    demo_reset_enabled: bool | None = None,
) -> dict:
    """
    Safely remove only confirmed simulated demo records while preserving all genuine records.
    Requires explicit configuration enablement (ENABLE_DEMO_RESET=true) and confirmation.
    If a dispatch's association to a simulated incident cannot be established safely
    (or its incident has is_simulated=False), the dispatch is preserved.
    """
    is_enabled = settings.enable_demo_reset if demo_reset_enabled is None else demo_reset_enabled
    if not is_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo reset endpoint is disabled by server configuration (ENABLE_DEMO_RESET=false).",
        )

    if confirm is not True:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit confirmation (confirm=true) is required to reset simulated demo data.",
        )

    sim_incidents = db.query(IncidentModel).filter(IncidentModel.is_simulated.is_(True)).all()
    sim_incident_ids = {inc.id for inc in sim_incidents}

    candidate_dispatches = db.query(DispatchModel).filter(DispatchModel.is_simulated.is_(True)).all()
    safe_delete_dispatch_ids: list[str] = []
    for disp in candidate_dispatches:
        parent_inc = db.get(IncidentModel, disp.incident_id)
        if parent_inc is not None and parent_inc.is_simulated is True:
            safe_delete_dispatch_ids.append(disp.id)

    deleted_events = 0
    if safe_delete_dispatch_ids:
        deleted_events = (
            db.query(DispatchEventModel)
            .filter(DispatchEventModel.dispatch_id.in_(safe_delete_dispatch_ids))
            .delete(synchronize_session=False)
        )
        db.query(DispatchModel).filter(DispatchModel.id.in_(safe_delete_dispatch_ids)).delete(
            synchronize_session=False
        )

    deleted_incidents = 0
    for inc in sim_incidents:
        remaining_preserved_dispatch = (
            db.query(DispatchModel)
            .filter(DispatchModel.incident_id == inc.id)
            .first()
        )
        if remaining_preserved_dispatch is None:
            db.delete(inc)
            deleted_incidents += 1

    db.commit()

    # Keep seeded sample facilities intact without altering real records
    seed_facilities_if_empty(db)

    return {
        "status": "reset_complete",
        "deleted_simulated_incidents": deleted_incidents,
        "deleted_simulated_dispatches": len(safe_delete_dispatch_ids),
        "deleted_simulated_events": deleted_events,
        "preserved_incidents": db.query(IncidentModel).count(),
        "preserved_dispatches": db.query(DispatchModel).count(),
        "facilities_count": db.query(FacilityModel).count(),
    }
