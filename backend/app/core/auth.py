"""Purpose: Verifies Express-issued JWTs and enforces active-user role permissions for FastAPI.

Called by: FastAPI routers through get_current_user and require_role_permission dependencies.
"""
from typing import Optional
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database import get_session
from app.models import Permission, Role, RolePermission, User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> User:
    """Validates the bearer token and returns its active database user. Used by protected FastAPI routes."""
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="A valid sign-in token is required.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    try:
        claims = jwt.decode(
            credentials.credentials,
            settings.jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
        user_id = UUID(str(claims["sub"]))
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise unauthorized

    user = session.scalar(select(User).where(User.id == user_id, User.active.is_(True)))
    if user is None:
        raise unauthorized
    return user


def require_role_permission(role_name: str, permission_key: str):
    """Builds a dependency that requires an active user to have one role and permission."""

    def check_access(
        user: User = Depends(get_current_user),
        session: Session = Depends(get_session),
    ) -> User:
        """Checks role and permission rows before returning the authenticated user to a route."""
        role = session.scalar(select(Role).where(Role.id == user.role_id))
        if role is None or role.name.strip().upper() != role_name.strip().upper():
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This action is not available to this role.")
        granted = session.scalar(
            select(RolePermission.id)
            .join(Permission, Permission.id == RolePermission.permission_id)
            .where(RolePermission.role_id == user.role_id, Permission.key == permission_key)
        )
        if granted is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to do that.")
        return user

    return check_access
