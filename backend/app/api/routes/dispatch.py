from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import require_role
from app.database.connection import get_db
from app.database.models import OperatorUserModel
from app.schemas.dispatch import (
    DispatchCreate,
    DispatchEventOut,
    DispatchOut,
    DispatchStageUpdate,
)
from app.services.dispatch_service import (
    advance_dispatch_stage,
    create_dispatch,
    get_dispatch_history,
    get_dispatch_or_404,
    list_dispatches,
)


router = APIRouter(prefix="/api/dispatches", tags=["Dispatch"])


@router.post("", response_model=DispatchOut, status_code=status.HTTP_201_CREATED)
def api_create_dispatch(
    payload: DispatchCreate,
    db: Session = Depends(get_db),
    current_operator: OperatorUserModel = Depends(require_role("operator", "admin")),
):
    return create_dispatch(db, payload, current_operator=current_operator)


@router.get("", response_model=list[DispatchOut])
def api_list_dispatches(
    db: Session = Depends(get_db),
    _current_operator: OperatorUserModel = Depends(require_role("operator", "admin")),
):
    return list_dispatches(db)


@router.get("/{dispatch_id}", response_model=DispatchOut)
def api_get_dispatch(
    dispatch_id: str,
    db: Session = Depends(get_db),
    _current_operator: OperatorUserModel = Depends(require_role("operator", "admin")),
):
    return get_dispatch_or_404(db, dispatch_id)


@router.patch("/{dispatch_id}/stage", response_model=DispatchOut)
def api_advance_dispatch_stage(
    dispatch_id: str,
    payload: DispatchStageUpdate | None = None,
    db: Session = Depends(get_db),
    current_operator: OperatorUserModel = Depends(require_role("operator", "admin")),
):
    return advance_dispatch_stage(db, dispatch_id, payload, current_operator=current_operator)


@router.get("/{dispatch_id}/history", response_model=list[DispatchEventOut])
def api_get_dispatch_history(
    dispatch_id: str,
    db: Session = Depends(get_db),
    _current_operator: OperatorUserModel = Depends(require_role("operator", "admin")),
):
    return get_dispatch_history(db, dispatch_id)
