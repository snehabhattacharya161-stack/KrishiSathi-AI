"""Server-side session authentication and farmer-level authorization."""
from __future__ import annotations

import secrets
from typing import Optional

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import get_db
from .models import AuthSession, Farmer


def create_auth_session(
    db: Session,
    *,
    role: str,
    farmer_id: Optional[str] = None,
    display_label: str = "",
) -> AuthSession:
    """Issue a cryptographically random bearer token stored server-side."""
    token = secrets.token_urlsafe(32)
    sess = AuthSession(
        token=token,
        farmer_id=farmer_id,
        role=role,
        display_label=display_label,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return sess


def _extract_bearer_token(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
        )
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header format. Expected Bearer <token>.",
        )
    return parts[1].strip()


def get_current_session(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> AuthSession:
    token = _extract_bearer_token(authorization)
    sess = db.scalar(select(AuthSession).where(AuthSession.token == token))
    if sess is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token expired or invalid.",
        )
    return sess


def get_current_farmer(
    sess: AuthSession = Depends(get_current_session),
    db: Session = Depends(get_db),
) -> Farmer:
    """Resolve ONLY the authenticated farmer from their server-side token."""
    if sess.role != "farmer" or not sess.farmer_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Farmer authentication required. Extension worker tokens cannot access individual farmer data.",
        )
    farmer = db.scalar(select(Farmer).where(Farmer.id == sess.farmer_id))
    if farmer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Authenticated farmer record not found.",
        )
    return farmer


def require_extension_worker(
    sess: AuthSession = Depends(get_current_session),
) -> AuthSession:
    """Authorize extension worker sessions for aggregated analytics only."""
    if sess.role != "extension_worker":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Extension worker role required.",
        )
    return sess
