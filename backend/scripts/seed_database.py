"""Reads the supplied workbook and imports demo clients, projects, users, skills, requests, and relationships transactionally.

Called by: Run with a workbook path; refuses non-local or non-development databases.

Import the SupportIQ demo workbook into a local development database."""
import argparse
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

from openpyxl import load_workbook
from sqlalchemy import func, select

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.core.config import settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Client, DepartmentManager, DepartmentMember, EngineerProfile, EngineerSkill,
    ManagerProfile, Permission, Project, RegistrationRequest, RequesterProfile,
    RequesterProject, Role, RolePermission, SupportDepartment, User,
)


# Does: Converts a client label to a stable uppercase code. Used while loading client records.
def slug(value):
    return re.sub(r"[^A-Z0-9]+", "-", str(value or "").strip().upper()).strip("-")


# Does: Reads the account and client/project workbook tabs. Called before seed begins its DB transaction.
def read_workbook(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    accounts_sheet = workbook["Demo Login Accounts"]
    account_rows = list(accounts_sheet.iter_rows(values_only=True))
    account_headers = {str(v).strip(): i for i, v in enumerate(account_rows[0]) if v is not None}
    accounts = []
    for row in account_rows[1:]:
        item = {key: row[index] for key, index in account_headers.items()}
        if not item.get("Email"):
            continue
        item = {key: str(value).strip() if value is not None else "" for key, value in item.items()}
        item["Email"] = item["Email"].lower()
        if not all(item.get(field) for field in ("First Name", "Last Name", "Username", "Password", "Role")):
            raise ValueError("Every account needs first name, last name, username, password, and role.")
        if item["Role"] not in {"ADMIN", "MANAGER", "ENGINEER", "REQUESTER"}:
            raise ValueError("Workbook contains an unsupported role: {}".format(item["Role"]))
        if item.get("Account Status", "").upper() not in {"APPROVED", "PENDING"}:
            raise ValueError("Workbook contains an unsupported account status.")
        accounts.append(item)

    projects_sheet = workbook["Clients and Projects"]
    project_rows = list(projects_sheet.iter_rows(values_only=True))
    project_headers = {str(v).strip(): i for i, v in enumerate(project_rows[0]) if v is not None}
    projects = []
    for row in project_rows[1:]:
        item = {key: row[index] for key, index in project_headers.items()}
        if not item.get("Project Name"):
            continue
        projects.append({key: str(value).strip() if value is not None else "" for key, value in item.items()})
    workbook.close()
    return accounts, projects


# Does: Finds or inserts a canonical built-in role. Called once for each required role.
def ensure_role(session, name):
    role = session.scalar(select(Role).where(func.upper(Role.name) == name))
    if role is None:
        role = Role(name=name, description="SupportIQ {} role".format(name.lower()), self_service_selectable=name == "REQUESTER")
        session.add(role)
        session.flush()
    return role


# Does: Finds a matching account or inserts a new one with a bcrypt hash. Called for approved workbook accounts.
def ensure_user(session, item, role):
    by_email = session.scalar(select(User).where(func.lower(User.email) == item["Email"].lower()))
    by_username = session.scalar(select(User).where(func.lower(User.username) == item["Username"].lower()))
    if by_email is not None or by_username is not None:
        if by_email is not None and by_username is by_email and by_email.role_id == role.id:
            return by_email, False
        raise RuntimeError("Workbook identity conflicts with an existing user (email/username match). No credentials were changed.")
    user = User(
        username=item["Username"], first_name=item["First Name"], last_name=item["Last Name"],
        full_name="{} {}".format(item["First Name"], item["Last Name"]),
        email=item["Email"], password_hash=hash_password(item["Password"]), role_id=role.id,
        active=item["Account Status"].upper() == "APPROVED",
    )
    session.add(user)
    session.flush()
    return user, True


# Does: Checks development safeguards and imports all workbook records in one transaction. Called by main.
def seed(workbook_path):
    if settings.app_env not in {"development", "local"} or urlparse(settings.database_url).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError("Workbook seeding is restricted to APP_ENV=development/local and a localhost PostgreSQL database.")
    accounts, workbook_projects = read_workbook(workbook_path)
    counts = {"clients": 0, "projects": 0, "users": 0, "pending_requests": 0, "skills": 0, "project_links": 0}
    with SessionLocal.begin() as session:
        roles = {name: ensure_role(session, name) for name in ("ADMIN", "MANAGER", "ENGINEER", "REQUESTER")}
        permission_definitions = [
            ("clients.read", "View clients"), ("clients.write", "Manage clients"),
            ("projects.read", "View projects"), ("projects.write", "Manage projects"),
        ]
        for key, description in permission_definitions:
            permission = session.scalar(select(Permission).where(Permission.key == key))
            if permission is None:
                permission = Permission(key=key, description=description)
                session.add(permission)
                session.flush()
            pair = session.scalar(select(RolePermission).where(RolePermission.role_id == roles["ADMIN"].id, RolePermission.permission_id == permission.id))
            if pair is None:
                session.add(RolePermission(role_id=roles["ADMIN"].id, permission_id=permission.id))

        clients = {}
        for record in workbook_projects:
            client_name = record["Client"]
            if client_name in clients:
                continue
            code = slug(client_name)[:40]
            client = session.scalar(select(Client).where(Client.client_code == code))
            if client is None:
                name_match = session.scalar(select(Client).where(func.lower(Client.name) == client_name.lower()))
                if name_match is not None:
                    raise RuntimeError("Client name/code collision for {}.".format(client_name))
                client = Client(name=client_name, client_code=code, active=True)
                session.add(client)
                session.flush()
                counts["clients"] += 1
            elif client.name != client_name:
                raise RuntimeError("Client code {} already belongs to a different client.".format(code))
            clients[client_name] = client

        projects = {}
        for record in workbook_projects:
            client = clients[record["Client"]]
            project = session.scalar(select(Project).where(Project.project_code == record["Project Code"]))
            if project is None:
                name_match = session.scalar(select(Project).where(Project.client_id == client.id, func.lower(Project.name) == record["Project Name"].lower()))
                if name_match is not None:
                    raise RuntimeError("Project name/code collision for {}.".format(record["Project Name"]))
                project = Project(name=record["Project Name"], project_code=record["Project Code"], client_id=client.id, active=record["Status"].lower() == "active")
                session.add(project)
                session.flush()
                counts["projects"] += 1
            elif project.name != record["Project Name"] or project.client_id != client.id:
                raise RuntimeError("Project code {} conflicts with existing project data.".format(record["Project Code"]))
            projects[record["Project Name"]] = project

        departments = {d.name: d for d in session.scalars(select(SupportDepartment)).all()}
        account_users = {}
        pending = []
        for item in accounts:
            role = roles[item["Role"]]
            if item["Account Status"].upper() == "PENDING":
                existing = session.scalar(select(RegistrationRequest).where(
                    (func.lower(RegistrationRequest.email) == item["Email"].lower()) |
                    (func.lower(RegistrationRequest.username) == item["Username"].lower())
                ))
                if existing is not None:
                    if existing.email.lower() != item["Email"].lower() or existing.username.lower() != item["Username"].lower() or existing.requested_role_id != role.id:
                        raise RuntimeError("Workbook pending request conflicts with existing registration data.")
                else:
                    pending.append((item, role))
                continue
            user, created = ensure_user(session, item, role)
            account_users[item["Username"]] = user
            counts["users"] += int(created)
            dept_name = item.get("Support Department")
            if item["Role"] == "MANAGER":
                if dept_name not in departments:
                    raise RuntimeError("Unknown support department in workbook: {}".format(dept_name))
                profile = session.get(ManagerProfile, user.id)
                if profile is None:
                    profile = ManagerProfile(user_id=user.id)
                    session.add(profile)
                    session.flush()
                assignment = session.scalar(select(DepartmentManager).where(DepartmentManager.department_id == departments[dept_name].id, DepartmentManager.active.is_(True)))
                if assignment is not None and assignment.manager_id != user.id:
                    raise RuntimeError("{} already has an active manager. Workbook manager {} cannot be assigned without changing existing organization data.".format(dept_name, item["Username"]))
                if assignment is None:
                    admin_username = next((row["Username"] for row in accounts if row["Role"] == "ADMIN"), None)
                    admin = account_users.get(admin_username)
                    session.add(DepartmentManager(department_id=departments[dept_name].id, manager_id=user.id, assigned_by=admin.id if admin else None, active=True))
            elif item["Role"] == "ENGINEER":
                if dept_name not in departments:
                    raise RuntimeError("Unknown support department in workbook: {}".format(dept_name))
                if session.get(EngineerProfile, user.id) is None:
                    session.add(EngineerProfile(user_id=user.id))
                    session.flush()
                membership = session.scalar(select(DepartmentMember).where(DepartmentMember.engineer_id == user.id, DepartmentMember.active.is_(True)))
                if membership is not None and membership.department_id != departments[dept_name].id:
                    raise RuntimeError("Engineer has a conflicting active department assignment.")
                if membership is None:
                    session.add(DepartmentMember(department_id=departments[dept_name].id, engineer_id=user.id, active=True))
                for position, skill in enumerate(filter(None, item.get("Technical Skills", "").split(";"))):
                    skill = skill.strip()
                    if not skill:
                        continue
                    existing_skill = session.scalar(select(EngineerSkill).where(EngineerSkill.engineer_id == user.id, func.lower(EngineerSkill.skill_name) == skill.lower()))
                    if existing_skill is None:
                        session.add(EngineerSkill(engineer_id=user.id, skill_name=skill, proficiency="Advanced" if position == 0 else "Intermediate"))
                        counts["skills"] += 1
            elif item["Role"] == "REQUESTER":
                profile = session.get(RequesterProfile, user.id)
                if profile is None:
                    profile = RequesterProfile(user_id=user.id)
                    session.add(profile)
                    session.flush()
                project = projects.get(item.get("Project", ""))
                if project is None:
                    raise RuntimeError("Approved requester has an unknown workbook project.")
                link = session.scalar(select(RequesterProject).where(RequesterProject.requester_user_id == user.id, RequesterProject.project_id == project.id))
                if link is None:
                    session.add(RequesterProject(requester_user_id=user.id, project_id=project.id, is_primary=True, status="active"))
                    counts["project_links"] += 1

        for item, role in pending:
            project = projects.get(item.get("Project", ""))
            if project is None:
                raise RuntimeError("Pending requester has an unknown workbook project.")
            session.add(RegistrationRequest(
                username=item["Username"], first_name=item["First Name"], last_name=item["Last Name"],
                email=item["Email"], password_hash=hash_password(item["Password"]), requested_role_id=role.id,
                reason="Development demo registration request.", status="pending", project_id=project.id,
            ))
            counts["pending_requests"] += 1
    return counts


# Does: Reads the workbook path argument and reports the seed result. Called when this script is executed directly.
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path, help="Path to SupportIQ_Demo_Users_and_Projects.xlsx")
    args = parser.parse_args()
    try:
        counts = seed(args.workbook)
    except Exception as error:
        print("Workbook seed failed; transaction rolled back: {}".format(error), file=sys.stderr)
        return 1
    print("Development workbook data imported:")
    for key, value in counts.items():
        print("{}: {}".format(key.replace("_", " "), value))
    print("Existing user credentials were preserved.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
