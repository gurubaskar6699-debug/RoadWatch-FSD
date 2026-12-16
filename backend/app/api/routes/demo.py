from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import require_role
from app.database.connection import get_db
from app.database.models import OperatorUserModel
from app.services.demo_service import reset_simulated_demo_data


router = APIRouter(prefix="/api/demo", tags=["Demo"])


class DemoResetRequest(BaseModel):
    confirm: bool = Field(
        ...,
        description="Must be true to confirm deletion of is_simulated=true records.",
    )


class DemoResetResponse(BaseModel):
    status: str
    deleted_simulated_incidents: int
    deleted_simulated_dispatches: int
    deleted_simulated_events: int
    preserved_incidents: int
    preserved_dispatches: int
    facilities_count: int


@router.post("/reset", response_model=DemoResetResponse)
def api_reset_demo_data(
    payload: DemoResetRequest,
    db: Session = Depends(get_db),
    _admin: OperatorUserModel = Depends(require_role("admin")),
):
    return reset_simulated_demo_data(db=db, confirm=payload.confirm)
