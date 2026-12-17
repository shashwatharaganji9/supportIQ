"""Purpose: Declares SQLAlchemy models for roles, users, registration, organization, clients, projects, and associations.

Called by: Imported by FastAPI routes, seed scripts, and SQLAlchemy consumers.
"""
import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    description: Mapped[str] = mapped_column(Text, default="")
    self_service_selectable: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Permission(Base):
    __tablename__ = "permissions"

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    key: Mapped[str] = mapped_column(String(120), unique=True)
    description: Mapped[str] = mapped_column(Text, default="")


class RolePermission(Base):
    __tablename__ = "role_permissions"
    __table_args__ = (UniqueConstraint("role_id", "permission_id", name="role_permissions_role_id_permission_id_key"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id", ondelete="CASCADE"), nullable=False)
    permission_id: Mapped[int] = mapped_column(ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("users_email_lower_key", func.lower(text("email")), unique=True),
        Index("users_username_lower_key", func.lower(text("username")), unique=True),
        Index("users_role_id_idx", "role_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    username: Mapped[str] = mapped_column(String(120), unique=True)
    first_name: Mapped[Optional[str]] = mapped_column(String(80))
    last_name: Mapped[Optional[str]] = mapped_column(String(80))
    full_name: Mapped[Optional[str]] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id", ondelete="RESTRICT"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class RegistrationRequest(Base):
    __tablename__ = "registration_requests"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    username: Mapped[str] = mapped_column(String(120))
    first_name: Mapped[Optional[str]] = mapped_column(String(80))
    last_name: Mapped[Optional[str]] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(255))
    password_hash: Mapped[Optional[str]] = mapped_column(Text)
    requested_role_id: Mapped[int] = mapped_column(ForeignKey("roles.id", ondelete="RESTRICT"))
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    reviewed_by: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    project_id: Mapped[Optional[int]] = mapped_column(ForeignKey("projects.id", ondelete="RESTRICT"))


class RequesterProfile(Base):
    __tablename__ = "requester_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    employee_id: Mapped[Optional[str]] = mapped_column(String(80), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class EngineerProfile(Base):
    __tablename__ = "engineer_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    employee_id: Mapped[Optional[str]] = mapped_column(String(80), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ManagerProfile(Base):
    __tablename__ = "manager_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    employee_id: Mapped[Optional[str]] = mapped_column(String(80), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class SupportDepartment(Base):
    __tablename__ = "support_departments"
    __table_args__ = (
        CheckConstraint("department_code ~ '^[A-Z][A-Z0-9_]{1,29}$'", name="support_departments_code_format_check"),
        Index("support_departments_active_name_idx", "active", "name"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    department_code: Mapped[str] = mapped_column(String(30), unique=True)
    description: Mapped[str] = mapped_column(Text, default="")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class DepartmentManager(Base):
    __tablename__ = "department_managers"
    __table_args__ = (
        Index("department_managers_one_active_department_idx", "department_id", unique=True, postgresql_where=text("active = TRUE")),
        Index("department_managers_one_active_manager_idx", "manager_id", unique=True, postgresql_where=text("active = TRUE")),
        CheckConstraint("(active AND ended_at IS NULL) OR (NOT active AND ended_at IS NOT NULL)", name="department_managers_active_dates_check"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("support_departments.id", ondelete="RESTRICT"))
    manager_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("manager_profiles.user_id", ondelete="RESTRICT"))
    assigned_by: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))


class DepartmentMember(Base):
    __tablename__ = "department_members"
    __table_args__ = (
        Index("department_members_one_active_engineer_idx", "engineer_id", unique=True, postgresql_where=text("active = TRUE")),
        Index("department_members_active_department_idx", "department_id", postgresql_where=text("active = TRUE")),
        CheckConstraint("(active AND ended_at IS NULL) OR (NOT active AND ended_at IS NOT NULL)", name="department_members_active_dates_check"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("support_departments.id", ondelete="RESTRICT"))
    engineer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("engineer_profiles.user_id", ondelete="RESTRICT"))
    assigned_by: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))


class EngineerSkill(Base):
    __tablename__ = "engineer_skills"
    __table_args__ = (
        CheckConstraint("proficiency IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')", name="engineer_skills_proficiency_check"),
        Index("engineer_skills_engineer_skill_lower_key", "engineer_id", func.lower(text("skill_name")), unique=True),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    engineer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("engineer_profiles.user_id", ondelete="CASCADE"))
    skill_name: Mapped[str] = mapped_column(String(120))
    proficiency: Mapped[str] = mapped_column(String(20), default="Beginner")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Client(Base):
    __tablename__ = "clients"
    __table_args__ = (Index("clients_active_name_idx", "active", "name"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    name: Mapped[str] = mapped_column(String(160), unique=True)
    client_code: Mapped[str] = mapped_column(String(40), unique=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (UniqueConstraint("client_id", "name", name="projects_client_name_key"), Index("projects_client_active_idx", "client_id", "active", "name"))

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id", ondelete="RESTRICT"))
    name: Mapped[str] = mapped_column(String(180))
    project_code: Mapped[str] = mapped_column(String(50), unique=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class RequesterProject(Base):
    __tablename__ = "requester_projects"
    __table_args__ = (
        UniqueConstraint("requester_user_id", "project_id", name="requester_projects_requester_project_key"),
        CheckConstraint("status IN ('active', 'inactive')", name="requester_projects_status_check"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    requester_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("requester_profiles.user_id", ondelete="CASCADE"))
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="RESTRICT"))
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    status: Mapped[str] = mapped_column(String(20), default="active")


class Ticket(Base):
    """Stores a support request and its current lifecycle state."""

    __tablename__ = "tickets"
    __table_args__ = (
        CheckConstraint("priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", name="tickets_priority_check"),
        CheckConstraint("complexity IS NULL OR complexity IN ('LOW', 'MEDIUM', 'HIGH')", name="tickets_complexity_check"),
        CheckConstraint("status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED')", name="tickets_status_check"),
        CheckConstraint("(status = 'COMPLETED' AND completed_at IS NOT NULL) OR (status <> 'COMPLETED' AND completed_at IS NULL)", name="tickets_completed_at_state_check"),
        Index("tickets_requester_created_idx", "requester_user_id", "created_at"),
        Index("tickets_department_queue_idx", "support_department_id", "status", "created_at"),
        Index("tickets_project_created_idx", "project_id", "created_at"),
        Index("tickets_assigned_engineer_status_idx", "assigned_engineer_id", "status", postgresql_where=text("assigned_engineer_id IS NOT NULL")),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    ticket_number: Mapped[str] = mapped_column(String(32), unique=True, server_default=text("'SUP-' || nextval('support_ticket_number_seq')::text"))
    title: Mapped[str] = mapped_column(String(180))
    description: Mapped[str] = mapped_column(Text)
    requester_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("requester_profiles.user_id", ondelete="RESTRICT"))
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="RESTRICT"))
    support_department_id: Mapped[int] = mapped_column(ForeignKey("support_departments.id", ondelete="RESTRICT"))
    category: Mapped[str] = mapped_column(String(80))
    priority: Mapped[str] = mapped_column(String(10))
    complexity: Mapped[Optional[str]] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(20), default="NOT_STARTED")
    assigned_engineer_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("engineer_profiles.user_id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))


class TicketHistory(Base):
    """Stores append-only audit events for a ticket."""

    __tablename__ = "ticket_history"
    __table_args__ = (Index("ticket_history_ticket_changed_idx", "ticket_id", "changed_at", "id"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    ticket_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tickets.id", ondelete="RESTRICT"))
    changed_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    change_type: Mapped[str] = mapped_column(String(40))
    old_value: Mapped[Optional[dict]] = mapped_column(JSONB)
    new_value: Mapped[Optional[dict]] = mapped_column(JSONB)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
