"""Purpose: Implements requester ticket validation, persistence, list/detail reads, and creation audit events.

Called by: backend/app/routers/tickets.py for protected ticket endpoints.
"""
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Client,
    Project,
    RequesterProject,
    SupportDepartment,
    Ticket,
    TicketHistory,
    User,
)
from app.ticket_schemas import TicketCategory, TicketRequest


class TicketServiceError(Exception):
    """Carries a safe validation message and HTTP status from the ticket service to its router."""

    def __init__(self, message: str, status_code: int = 400):
        self.message = message
        self.status_code = status_code
        super().__init__(message)


def list_requester_projects(session: Session, requester_id: UUID) -> list[dict[str, Any]]:
    """Returns only active projects linked to this requester; used by the ticket form dropdown."""
    rows = session.execute(
        select(Project.id, Project.name, Client.name.label("client_name"))
        .join(RequesterProject, RequesterProject.project_id == Project.id)
        .join(Client, Client.id == Project.client_id)
        .where(
            RequesterProject.requester_user_id == requester_id,
            RequesterProject.status == "active",
            Project.active.is_(True),
            Client.active.is_(True),
        )
        .order_by(Client.name, Project.name)
    ).all()
    return [dict(id=row.id, name=row.name, client_name=row.client_name) for row in rows]


def list_active_departments(session: Session) -> list[dict[str, Any]]:
    """Returns active support departments for the ticket form; called by GET /departments."""
    rows = session.execute(
        select(SupportDepartment.id, SupportDepartment.name)
        .where(SupportDepartment.active.is_(True))
        .order_by(SupportDepartment.name)
    ).all()
    return [dict(id=row.id, name=row.name) for row in rows]


def _ticket_summary(session: Session, ticket: Ticket) -> dict[str, Any]:
    """Builds the safe summary shared by requester list and detail responses."""
    project = session.get(Project, ticket.project_id)
    client = session.get(Client, project.client_id) if project else None
    department = session.get(SupportDepartment, ticket.support_department_id)
    engineer = session.get(User, ticket.assigned_engineer_id) if ticket.assigned_engineer_id else None
    return {
        "id": ticket.id,
        "ticket_number": ticket.ticket_number,
        "title": ticket.title,
        "project_id": ticket.project_id,
        "project_name": project.name if project else "",
        "client_name": client.name if client else "",
        "support_department_id": ticket.support_department_id,
        "support_department_name": department.name if department else "",
        "category": ticket.category,
        "priority": ticket.priority,
        "complexity": ticket.complexity,
        "status": ticket.status,
        "assigned_engineer_name": (engineer.full_name or engineer.username) if engineer else None,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "completed_at": ticket.completed_at,
    }


def create_requester_ticket(session: Session, requester: User, request: TicketRequest) -> dict[str, Any]:
    """Validates ownership, writes a ticket and CREATED history row atomically, and returns its summary."""
    association = session.scalar(
        select(RequesterProject)
        .join(Project, Project.id == RequesterProject.project_id)
        .join(Client, Client.id == Project.client_id)
        .where(
            RequesterProject.requester_user_id == requester.id,
            RequesterProject.project_id == request.project_id,
            RequesterProject.status == "active",
            Project.active.is_(True),
            Client.active.is_(True),
        )
        .with_for_update(of=RequesterProject)
    )
    if association is None:
        raise TicketServiceError("Select an active project associated with your account.", 403)

    department = session.scalar(
        select(SupportDepartment)
        .where(SupportDepartment.id == request.support_department_id, SupportDepartment.active.is_(True))
        .with_for_update()
    )
    if department is None:
        raise TicketServiceError("Select an active support department.", 400)

    try:
        ticket = Ticket(
            title=request.title,
            description=request.description,
            requester_user_id=requester.id,
            project_id=request.project_id,
            support_department_id=department.id,
            category=TicketCategory(request.category).value,
            priority=request.priority.value,
            complexity=None,
            status="NOT_STARTED",
            assigned_engineer_id=None,
        )
        session.add(ticket)
        session.flush()
        session.add(
            TicketHistory(
                ticket_id=ticket.id,
                changed_by_user_id=requester.id,
                change_type="CREATED",
                old_value=None,
                new_value={"ticketNumber": ticket.ticket_number, "status": ticket.status},
            )
        )
        session.commit()
        session.refresh(ticket)
    except Exception:
        session.rollback()
        raise
    return _ticket_summary(session, ticket)


def list_requester_tickets(session: Session, requester_id: UUID) -> list[dict[str, Any]]:
    """Returns the signed-in requester's tickets newest first; called by GET /api/tickets."""
    tickets = session.scalars(
        select(Ticket)
        .where(Ticket.requester_user_id == requester_id)
        .order_by(Ticket.created_at.desc(), Ticket.ticket_number.desc())
    ).all()
    return [_ticket_summary(session, ticket) for ticket in tickets]


def get_requester_ticket(session: Session, requester_id: UUID, ticket_number: str) -> dict[str, Any]:
    """Returns one ticket only when it belongs to the signed-in requester; called by ticket detail GET."""
    ticket = session.scalar(
        select(Ticket).where(Ticket.ticket_number == ticket_number, Ticket.requester_user_id == requester_id)
    )
    if ticket is None:
        raise TicketServiceError("Ticket not found.", 404)

    history_rows = session.execute(
        select(TicketHistory, User.full_name, User.username)
        .outerjoin(User, User.id == TicketHistory.changed_by_user_id)
        .where(TicketHistory.ticket_id == ticket.id)
        .order_by(TicketHistory.changed_at, TicketHistory.id)
    ).all()
    result = _ticket_summary(session, ticket)
    result["description"] = ticket.description
    result["history"] = [
        {
            "id": row[0].id,
            "change_type": row[0].change_type,
            "changed_by_name": row[1] or row[2],
            "old_value": row[0].old_value,
            "new_value": row[0].new_value,
            "changed_at": row[0].changed_at,
        }
        for row in history_rows
    ]
    return result
