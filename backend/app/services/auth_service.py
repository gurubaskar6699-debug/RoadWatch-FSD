from datetime import datetime, timezone
import secrets
import uuid
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.rate_limit import (
    LoginRateLimiter,
    login_rate_limiter,
    raise_rate_limit_exceeded,
)
from app.core.security import (
    create_access_token,
    generate_session_id,
    hash_password,
    verify_password,
)
from app.database.models import OperatorSessionModel, OperatorUserModel
from app.schemas.auth import LoginRequest, LoginResponse, OperatorProfileOut, OperatorRole


# High-entropy Argon2id hash generated in-memory for constant-time unknown-username checks
_DUMMY_PASSWORD_HASH: str = hash_password(secrets.token_urlsafe(32))

INVALID_CREDENTIALS_DETAIL = "Invalid username or password."


def create_operator_user(
    db: Session,
    *,
    username: str,
    display_name: str,
    password: str,
    role: OperatorRole = "operator",
    is_active: bool = True,
) -> OperatorUserModel:
    cleaned_username = username.strip()
    existing = (
        db.query(OperatorUserModel)
        .filter(OperatorUserModel.username == cleaned_username)
        .first()
    )
    if existing is not None:
        raise ValueError(f"Operator username '{cleaned_username}' already exists.")

    operator = OperatorUserModel(
        id=f"OPR-{datetime.now(timezone.utc).year}-{uuid.uuid4().hex[:8].upper()}",
        username=cleaned_username,
        display_name=display_name.strip(),
        role=role,
        password_hash=hash_password(password),
        is_active=is_active,
        token_version=1,
    )
    db.add(operator)
    db.commit()
    db.refresh(operator)
    return operator


def authenticate_operator(
    db: Session,
    payload: LoginRequest,
    *,
    client_ip: str | None = None,
    rate_limiter: LoginRateLimiter | None = None,
) -> LoginResponse:
    limiter = rate_limiter or login_rate_limiter
    if client_ip is not None:
        pre_check = limiter.check_allowed(client_ip=client_ip, username=payload.username)
        if not pre_check.allowed:
            raise_rate_limit_exceeded(pre_check.retry_after_seconds)

    operator = (
        db.query(OperatorUserModel)
        .filter(OperatorUserModel.username == payload.username)
        .first()
    )
    if operator is None:
        verify_password(payload.password, _DUMMY_PASSWORD_HASH)
        if client_ip is not None:
            rec = limiter.record_failure(client_ip=client_ip, username=payload.username)
            if not rec.allowed:
                raise_rate_limit_exceeded(rec.retry_after_seconds)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS_DETAIL,
            headers={"WWW-Authenticate": "Bearer"},
        )

    password_valid = verify_password(payload.password, operator.password_hash)
    if not password_valid or not operator.is_active:
        if client_ip is not None:
            rec = limiter.record_failure(client_ip=client_ip, username=payload.username)
            if not rec.allowed:
                raise_rate_limit_exceeded(rec.retry_after_seconds)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS_DETAIL,
            headers={"WWW-Authenticate": "Bearer"},
        )

    if client_ip is not None:
        limiter.reset_on_success(client_ip=client_ip, username=payload.username)

    session_id = generate_session_id()
    token, expires_at = create_access_token(operator=operator, session_id=session_id)
    session = OperatorSessionModel(
        id=session_id,
        operator_id=operator.id,
        expires_at=expires_at,
    )
    db.add(session)
    db.commit()

    return LoginResponse(
        access_token=token,
        token_type="bearer",
        expires_at=expires_at,
        operator=OperatorProfileOut.model_validate(operator),
    )


def revoke_operator_session(db: Session, session: OperatorSessionModel) -> dict:
    if session.revoked_at is None:
        session.revoked_at = datetime.now(timezone.utc)
        db.commit()
    return {"status": "logged_out", "session_id": session.id}
