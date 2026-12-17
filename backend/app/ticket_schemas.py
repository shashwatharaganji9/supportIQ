"""Purpose: Defines validation and response shapes for requester ticket endpoints.

Called by: Imported by the FastAPI ticket router and ticket service.
"""
from datetime import datetime
from enum import Enum
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    """Converts snake_case model fields to the camelCase JSON names used by React."""
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class TicketCategory(str, Enum):
    """Lists the initial ticket categories; add values here to extend the form."""

    NETWORK_CONNECTIVITY = "NETWORK_CONNECTIVITY"
    HARDWARE_FAILURE = "HARDWARE_FAILURE"
    SOFTWARE_APPLICATION = "SOFTWARE_APPLICATION"
    DATABASE_ISSUE = "DATABASE_ISSUE"
    ACCESS_PERMISSIONS = "ACCESS_PERMISSIONS"
    EMAIL_COLLABORATION = "EMAIL_COLLABORATION"
    CLOUD_INFRASTRUCTURE = "CLOUD_INFRASTRUCTURE"
    OTHER = "OTHER"


class TicketPriority(str, Enum):
    """Defines the urgency choices a requester can select."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class TicketRequest(BaseModel):
    """Validates ticket fields accepted from the requester form."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=5, max_length=180)
    description: str = Field(min_length=10, max_length=10000)
    project_id: int = Field(gt=0)
    support_department_id: int = Field(gt=0)
    category: TicketCategory
    priority: TicketPriority


class TicketProjectOption(BaseModel):
    """Represents a project the authenticated requester is allowed to select."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)

    id: int
    name: str
    client_name: str


class TicketDepartmentOption(BaseModel):
    """Represents an active support department available on the requester form."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)

    id: int
    name: str


class TicketHistoryItem(BaseModel):
    """Represents one audit event shown on the ticket details page."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)

    id: int
    change_type: str
    changed_by_name: Optional[str] = None
    old_value: Optional[dict[str, Any]] = None
    new_value: Optional[dict[str, Any]] = None
    changed_at: datetime


class TicketSummary(BaseModel):
    """Defines the ticket list/detail fields returned to its requester."""

    model_config = ConfigDict(alias_generator=to_camel, from_attributes=True)

    id: UUID
    ticket_number: str
    title: str
    project_id: int
    project_name: str
    client_name: str
    support_department_id: int
    support_department_name: str
    category: TicketCategory
    priority: TicketPriority
    complexity: Optional[str] = None
    status: str
    assigned_engineer_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None


class TicketDetail(TicketSummary):
    """Adds the full issue description and audit history to a ticket summary."""

    description: str
    history: list[TicketHistoryItem]
