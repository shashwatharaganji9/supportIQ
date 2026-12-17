"""Purpose: Exposes requester project choices, ticket creation, own-ticket listing, and ticket details.

Called by: Mounted at /api/tickets by backend/app/main.py.
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_role_permission
from app.database import get_session
from app.models import User
from app.services.ticket_service import (
    TicketServiceError,
    create_requester_ticket,
    get_requester_ticket,
    list_active_departments,
    list_requester_projects,
    list_requester_tickets,
)
from app.ticket_schemas import TicketDetail, TicketDepartmentOption, TicketProjectOption, TicketRequest, TicketSummary

router = APIRouter(prefix="/api/tickets", tags=["tickets"])
requester_read = require_role_permission("REQUESTER", "tickets.read")
requester_create = require_role_permission("REQUESTER", "tickets.create")


@router.get("/projects", response_model=List[TicketProjectOption])
def requester_projects(
    requester: User = Depends(requester_read),
    session: Session = Depends(get_session),
):
    """Returns active projects linked to the authenticated Requester for the creation form."""
    return list_requester_projects(session, requester.id)


@router.get("/departments", response_model=List[TicketDepartmentOption])
def departments(
    _requester: User = Depends(requester_create),
    session: Session = Depends(get_session),
):
    """Returns active support departments to a Requester with ticket creation permission."""
    return list_active_departments(session)


@router.post("", response_model=TicketSummary, status_code=status.HTTP_201_CREATED)
def create_ticket(
    request: TicketRequest,
    requester: User = Depends(requester_create),
    session: Session = Depends(get_session),
):
    """Creates an unassigned NOT_STARTED ticket and its creation audit event for the signed-in Requester."""
    try:
        return create_requester_ticket(session, requester, request)
    except TicketServiceError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)


@router.get("", response_model=List[TicketSummary])
def my_tickets(
    requester: User = Depends(requester_read),
    session: Session = Depends(get_session),
):
    """Lists only tickets owned by the authenticated Requester."""
    return list_requester_tickets(session, requester.id)


@router.get("/{ticket_number}", response_model=TicketDetail)
def ticket_details(
    ticket_number: str,
    requester: User = Depends(requester_read),
    session: Session = Depends(get_session),
):
    """Returns description and audit history only when the ticket belongs to this Requester."""
    try:
        return get_requester_ticket(session, requester.id, ticket_number)
    except TicketServiceError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)
