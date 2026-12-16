from typing import Tuple
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.rate_limit import extract_client_ip
from app.core.security import get_current_auth_context, get_current_operator
from app.database.connection import get_db
from app.database.models import OperatorSessionModel, OperatorUserModel
from app.schemas.auth import LoginRequest, LoginResponse, LogoutResponse, OperatorProfileOut
from app.services.auth_service import authenticate_operator, revoke_operator_session


router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse)
def api_login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)):
    return authenticate_operator(
        db=db,
        payload=payload,
        client_ip=extract_client_ip(request),
    )


@router.post("/logout", response_model=LogoutResponse)
def api_logout(
    auth_ctx: Tuple[OperatorUserModel, OperatorSessionModel] = Depends(get_current_auth_context),
    db: Session = Depends(get_db),
):
    return revoke_operator_session(db=db, session=auth_ctx[1])


@router.get("/me", response_model=OperatorProfileOut)
def api_get_me(current_operator: OperatorUserModel = Depends(get_current_operator)):
    return current_operator
