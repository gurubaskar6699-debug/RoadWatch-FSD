from datetime import datetime, timedelta, timezone
from typing import Callable, Tuple
import uuid

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from pwdlib import PasswordHash
from pwdlib.exceptions import PwdlibError
from pwdlib.hashers.argon2 import Argon2Hasher
from sqlalchemy.orm import Session

from app.core.config import Settings, resolve_signing_secret, settings
from app.database.connection import get_db
from app.database.models import OperatorSessionModel, OperatorUserModel


_password_hasher = PasswordHash((Argon2Hasher(),))
_bearer_scheme = HTTPBearer(auto_error=False)

ALLOWED_JWT_ALGORITHMS = ["HS256"]
REQUIRED_JWT_CLAIMS = ["sub", "role", "sid", "ver", "iss", "aud", "iat", "exp"]


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def hash_password(plain_password: str) -> str:
    if not plain_password or len(plain_password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, stored_hash: str) -> bool:
    if not plain_password or not stored_hash:
        return False
    try:
        return bool(_password_hasher.verify(plain_password, stored_hash))
    except PwdlibError:
        return False


def create_access_token(
    *,
    operator: OperatorUserModel,
    session_id: str,
    target_settings: Settings | None = None,
    expires_delta: timedelta | None = None,
) -> Tuple[str, datetime]:
    cfg = target_settings or settings
    secret = resolve_signing_secret(cfg)
    now = datetime.now(timezone.utc)
    ttl = expires_delta or timedelta(minutes=cfg.auth_token_ttl_minutes)
    expires_at = now + ttl

    payload = {
        "sub": operator.id,
        "role": operator.role,
        "sid": session_id,
        "ver": operator.token_version,
        "iss": cfg.auth_token_issuer,
        "aud": cfg.auth_token_audience,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, secret, algorithm="HS256")
    return token, expires_at


def decode_access_token(token: str, target_settings: Settings | None = None) -> dict:
    cfg = target_settings or settings
    secret = resolve_signing_secret(cfg)
    try:
        return jwt.decode(
            token,
            secret,
            algorithms=ALLOWED_JWT_ALGORITHMS,
            issuer=cfg.auth_token_issuer,
            audience=cfg.auth_token_audience,
            options={"require": REQUIRED_JWT_CLAIMS},
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def generate_session_id() -> str:
    return f"SES-{uuid.uuid4().hex[:16].upper()}"


def get_current_auth_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> Tuple[OperatorUserModel, OperatorSessionModel]:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Operator authentication credentials are required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    claims = decode_access_token(credentials.credentials)
    operator_id = str(claims.get("sub", ""))
    session_id = str(claims.get("sid", ""))
    token_ver = claims.get("ver")
    claim_role = claims.get("role")

    operator = db.get(OperatorUserModel, operator_id)
    if operator is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated operator not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not operator.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operator account is inactive.",
        )

    if token_ver != operator.token_version or claim_role != operator.role:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token claims are no longer valid.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    session = db.get(OperatorSessionModel, session_id)
    if session is None or session.operator_id != operator.id or session.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Operator session has been revoked or does not exist.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if _as_utc(session.expires_at) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Operator session has expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return operator, session


def get_current_operator(
    auth_ctx: Tuple[OperatorUserModel, OperatorSessionModel] = Depends(get_current_auth_context),
) -> OperatorUserModel:
    return auth_ctx[0]


def get_optional_operator(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> OperatorUserModel | None:
    """Return authenticated operator for valid Bearer credentials, None if Authorization is absent, else 401."""
    if request.headers.get("authorization") is None:
        return None
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or unsupported authorization credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    operator, _session = get_current_auth_context(credentials=credentials, db=db)
    return operator


def require_role(*allowed_roles: str) -> Callable[[OperatorUserModel], OperatorUserModel]:
    allowed = set(allowed_roles)

    def _role_guard(operator: OperatorUserModel = Depends(get_current_operator)) -> OperatorUserModel:
        if operator.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient permissions: requires role in {sorted(allowed)}.",
            )
        return operator

    return _role_guard
