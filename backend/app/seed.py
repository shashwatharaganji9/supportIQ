"""Seeds the original TechNova local development organization idempotently.

Called by: Run explicitly with python -m app.seed; limited to local development databases.

Idempotent, local-only TechNova Solutions demonstration data seeder."""

import os
import sys
from urllib.parse import urlparse
from typing import Dict, Iterable, List, Tuple, Type

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.database import SessionLocal
from app.models import (
    DepartmentManager,
    DepartmentMember,
    EngineerProfile,
    EngineerSkill,
    ManagerProfile,
    Permission,
    RegistrationRequest,
    RequesterProfile,
    Role,
    RolePermission,
    SupportDepartment,
    User,
)

DEPARTMENTS = [
    {"name": "Network Support", "code": "NETWORK", "description": "Network infrastructure, connectivity, Wi-Fi, VPN, and DNS support."},
    {"name": "Database Support", "code": "DATABASE", "description": "Database administration, performance, SQL, backups, and recovery."},
    {"name": "Hardware Support", "code": "HARDWARE", "description": "Employee devices, peripherals, diagnostics, and hardware support."},
    {"name": "Application Support", "code": "APPLICATION", "description": "Operating systems, business applications, and API troubleshooting."},
]

ROLE_DESCRIPTIONS = {
    "ADMIN": "TechNova Solutions administrator with organization-wide access.",
    "MANAGER": "Manages one assigned TechNova Solutions support department.",
    "ENGINEER": "Support engineer assigned to a department team.",
    "REQUESTER": "Employee who requests IT support.",
}

PERMISSIONS = [
    ("roles.read", "View roles"),
    ("roles.write", "Create, edit, and delete roles"),
    ("permissions.read", "View permissions"),
    ("permissions.write", "Create and edit permissions"),
    ("role_permissions.write", "Assign permissions to roles"),
    ("users.read", "View users"),
    ("users.write", "Create, edit, and delete users"),
    ("registration_requests.read", "View account registration requests"),
    ("registration_requests.review", "Approve or reject registration requests"),
    ("organization.read", "View the support organization"),
    ("departments.read", "View support departments"),
    ("departments.write", "Create and manage support departments"),
    ("manager_assignments.write", "Assign managers to departments"),
    ("department_members.read", "View a department team"),
    ("department_members.write", "Add or remove engineers in the assigned department"),
    ("engineer_skills.write", "Manage technical skills for department engineers"),
    ("profiles.read", "View user and role profiles"),
]

ROLE_PERMISSION_KEYS = {
    "MANAGER": {
        "organization.read", "departments.read", "department_members.read",
        "department_members.write", "engineer_skills.write", "profiles.read",
    },
    "ENGINEER": {
        "organization.read", "departments.read", "department_members.read", "profiles.read",
    },
    "REQUESTER": {"profiles.read"},
}

MANAGERS = [
    {"name": "Rahul Sharma", "username": "tn_demo_mgr_rahul", "email": "rahul.sharma@technova.example", "employee_id": "TN-MGR-001", "department_code": "NETWORK"},
    {"name": "Priya Nair", "username": "tn_demo_mgr_priya", "email": "priya.nair@technova.example", "employee_id": "TN-MGR-002", "department_code": "DATABASE"},
    {"name": "Arjun Rao", "username": "tn_demo_mgr_arjun", "email": "arjun.rao@technova.example", "employee_id": "TN-MGR-003", "department_code": "HARDWARE"},
    {"name": "Sneha Reddy", "username": "tn_demo_mgr_sneha", "email": "sneha.reddy@technova.example", "employee_id": "TN-MGR-004", "department_code": "APPLICATION"},
]

ENGINEERS = [
    {"name": "Ananya Desai", "username": "tn_demo_eng_network_01", "email": "ananya.desai@technova.example", "employee_id": "TN-ENG-001", "department_code": "NETWORK", "skills": [("Wi-Fi", "Advanced"), ("LAN", "Expert"), ("Network Troubleshooting", "Advanced")]},
    {"name": "Vikram Patel", "username": "tn_demo_eng_network_02", "email": "vikram.patel@technova.example", "employee_id": "TN-ENG-002", "department_code": "NETWORK", "skills": [("VPN", "Expert"), ("DNS", "Advanced"), ("Network Troubleshooting", "Intermediate")]},
    {"name": "Meera Iyer", "username": "tn_demo_eng_network_03", "email": "meera.iyer@technova.example", "employee_id": "TN-ENG-003", "department_code": "NETWORK", "skills": [("DNS", "Expert"), ("Wi-Fi", "Intermediate"), ("LAN", "Advanced")]},
    {"name": "Kavya Menon", "username": "tn_demo_eng_database_01", "email": "kavya.menon@technova.example", "employee_id": "TN-ENG-004", "department_code": "DATABASE", "skills": [("PostgreSQL", "Expert"), ("SQL", "Advanced"), ("Backup and Recovery", "Advanced")]},
    {"name": "Dev Malhotra", "username": "tn_demo_eng_database_02", "email": "dev.malhotra@technova.example", "employee_id": "TN-ENG-005", "department_code": "DATABASE", "skills": [("MySQL", "Advanced"), ("Database Performance", "Expert"), ("SQL", "Advanced")]},
    {"name": "Ishita Bose", "username": "tn_demo_eng_database_03", "email": "ishita.bose@technova.example", "employee_id": "TN-ENG-006", "department_code": "DATABASE", "skills": [("Backup and Recovery", "Expert"), ("PostgreSQL", "Advanced"), ("Database Performance", "Intermediate")]},
    {"name": "Sahil Verma", "username": "tn_demo_eng_hardware_01", "email": "sahil.verma@technova.example", "employee_id": "TN-ENG-007", "department_code": "HARDWARE", "skills": [("Laptop Troubleshooting", "Expert"), ("Hardware Diagnostics", "Advanced"), ("Desktop Support", "Advanced")]},
    {"name": "Nisha Kulkarni", "username": "tn_demo_eng_hardware_02", "email": "nisha.kulkarni@technova.example", "employee_id": "TN-ENG-008", "department_code": "HARDWARE", "skills": [("Desktop Support", "Expert"), ("Printer Support", "Advanced"), ("Laptop Troubleshooting", "Intermediate")]},
    {"name": "Rohan Das", "username": "tn_demo_eng_hardware_03", "email": "rohan.das@technova.example", "employee_id": "TN-ENG-009", "department_code": "HARDWARE", "skills": [("Printer Support", "Expert"), ("Hardware Diagnostics", "Expert"), ("Desktop Support", "Intermediate")]},
    {"name": "Aditi Sinha", "username": "tn_demo_eng_application_01", "email": "aditi.sinha@technova.example", "employee_id": "TN-ENG-010", "department_code": "APPLICATION", "skills": [("Windows Support", "Expert"), ("Application Troubleshooting", "Advanced"), ("API Troubleshooting", "Advanced")]},
    {"name": "Kabir Joshi", "username": "tn_demo_eng_application_02", "email": "kabir.joshi@technova.example", "employee_id": "TN-ENG-011", "department_code": "APPLICATION", "skills": [("Linux Support", "Advanced"), ("API Troubleshooting", "Expert"), ("Application Troubleshooting", "Advanced")]},
    {"name": "Tara Pillai", "username": "tn_demo_eng_application_03", "email": "tara.pillai@technova.example", "employee_id": "TN-ENG-012", "department_code": "APPLICATION", "skills": [("Windows Support", "Advanced"), ("Linux Support", "Intermediate"), ("Application Troubleshooting", "Expert")]},
]

REQUESTERS = [
    ("Neha Gupta", "tn_demo_req_01", "neha.gupta@technova.example", "TN-REQ-001"),
    ("Aditya Kulkarni", "tn_demo_req_02", "aditya.kulkarni@technova.example", "TN-REQ-002"),
    ("Pooja Shah", "tn_demo_req_03", "pooja.shah@technova.example", "TN-REQ-003"),
    ("Karthik Srinivasan", "tn_demo_req_04", "karthik.srinivasan@technova.example", "TN-REQ-004"),
    ("Simran Kaur", "tn_demo_req_05", "simran.kaur@technova.example", "TN-REQ-005"),
    ("Manav Bhatia", "tn_demo_req_06", "manav.bhatia@technova.example", "TN-REQ-006"),
    ("Aarohi Chawla", "tn_demo_req_07", "aarohi.chawla@technova.example", "TN-REQ-007"),
    ("Ritesh Anand", "tn_demo_req_08", "ritesh.anand@technova.example", "TN-REQ-008"),
    ("Diya Thomas", "tn_demo_req_09", "diya.thomas@technova.example", "TN-REQ-009"),
    ("Yash Agarwal", "tn_demo_req_10", "yash.agarwal@technova.example", "TN-REQ-010"),
]

PENDING_REQUESTS = [
    {"username": "tn_demo_pending_riya", "email": "riya.kapoor.pending@technova.example", "reason": "I need access to report laptop and account issues for my team."},
    {"username": "tn_demo_pending_karan", "email": "karan.mehta.pending@technova.example", "reason": "I need access to follow up on application support requests."},
]


# Does: Stops seeding unless APP_ENV and the PostgreSQL host indicate local development. Called before seed writes.
def _check_local_development() -> None:
    if settings.app_env not in {"development", "local"}:
        raise RuntimeError("Demo seeding is disabled. Set APP_ENV=development or local explicitly.")
    host = urlparse(settings.database_url).hostname
    if host not in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError("Demo seeding is limited to a localhost PostgreSQL database.")
    password = os.getenv("DEMO_SEED_PASSWORD", "")
    if len(password) < 12:
        raise RuntimeError("Set DEMO_SEED_PASSWORD to a development password of at least 12 characters.")
    if len(password.encode("utf-8")) > 72:
        raise RuntimeError("DEMO_SEED_PASSWORD must be no more than 72 UTF-8 bytes for bcrypt.")


# Does: Creates missing built-in roles and permissions and inserts any missing role mappings. Called by seed_demo_data.
def _ensure_roles_and_permissions(session: Session) -> Tuple[Dict[str, Role], Dict[str, Permission]]:
    roles: Dict[str, Role] = {}
    for role_name, description in ROLE_DESCRIPTIONS.items():
        role = session.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            role = Role(name=role_name, description=description, self_service_selectable=False)
            session.add(role)
        roles[role_name] = role
    session.flush()

    permissions: Dict[str, Permission] = {}
    for key, description in PERMISSIONS:
        permission = session.scalar(select(Permission).where(Permission.key == key))
        if permission is None:
            permission = Permission(key=key, description=description)
            session.add(permission)
        permissions[key] = permission
    session.flush()

    desired: Dict[str, set] = {"ADMIN": set(permissions)}
    legacy_admin = session.scalar(select(Role).where(Role.name == "Administrator"))
    if legacy_admin is not None:
        desired["Administrator"] = set(permissions)
        roles["Administrator"] = legacy_admin
    desired.update(ROLE_PERMISSION_KEYS)
    existing = set(
        session.execute(
            select(RolePermission.role_id, RolePermission.permission_id)
        ).all()
    )
    for role_name, keys in desired.items():
        role = roles[role_name]
        for key in keys:
            pair = (role.id, permissions[key].id)
            if pair not in existing:
                session.add(RolePermission(role_id=pair[0], permission_id=pair[1]))
    session.flush()
    return roles, permissions


# Does: Creates or verifies the four standard support departments. Called by seed_demo_data.
def _ensure_departments(session: Session) -> Dict[str, SupportDepartment]:
    departments: Dict[str, SupportDepartment] = {}
    for item in DEPARTMENTS:
        department = session.scalar(
            select(SupportDepartment).where(SupportDepartment.department_code == item["code"])
        )
        if department is None:
            name_conflict = session.scalar(
                select(SupportDepartment).where(SupportDepartment.name == item["name"])
            )
            if name_conflict is not None:
                raise RuntimeError("Department name/code conflict for {}.".format(item["name"]))
            department = SupportDepartment(
                name=item["name"], department_code=item["code"], description=item["description"], active=True
            )
            session.add(department)
            session.flush()
        elif department.name != item["name"]:
            raise RuntimeError("Existing department code {} belongs to another name.".format(item["code"]))
        departments[item["code"]] = department
    return departments


# Does: Finds a matching demo identity or creates it without changing an existing password. Called for each approved demo account.
def _ensure_user(session: Session, item: dict, role: Role, demo_password: str) -> Tuple[User, bool]:
    email_user = session.scalar(select(User).where(func.lower(User.email) == item["email"].lower()))
    username_user = session.scalar(select(User).where(func.lower(User.username) == item["username"].lower()))
    if email_user is not None or username_user is not None:
        if (
            email_user is None
            or username_user is None
            or email_user.id != username_user.id
            or email_user.email.lower() != item["email"].lower()
            or email_user.username.lower() != item["username"].lower()
            or email_user.role_id != role.id
            or email_user.full_name != item["name"]
            or not verify_password(demo_password, email_user.password_hash)
        ):
            raise RuntimeError("Demo account identity or credentials conflict with existing data: {}.".format(item["email"]))
        return email_user, False

    user = User(
        username=item["username"],
        full_name=item["name"],
        email=item["email"],
        password_hash=hash_password(demo_password),
        role_id=role.id,
        active=True,
    )
    session.add(user)
    session.flush()
    return user, True


# Does: Creates or verifies the profile for a manager, engineer, or requester. Called during account seeding.
def _ensure_profile(session: Session, model: Type, user: User, employee_id: str = None) -> None:
    profile = session.get(model, user.id)
    if profile is None:
        values = {"user_id": user.id}
        if employee_id is not None:
            values["employee_id"] = employee_id
        session.add(model(**values))
        session.flush()
        return
    if employee_id is None:
        return
    if profile.employee_id is not None and profile.employee_id != employee_id:
        raise RuntimeError("Existing profile employee ID conflicts for {}.".format(user.email))
    if profile.employee_id is None:
        used_by = session.scalar(
            select(model).where(model.employee_id == employee_id, model.user_id != user.id)
        )
        if used_by is not None:
            raise RuntimeError("Employee ID {} is already assigned.".format(employee_id))
        profile.employee_id = employee_id
        session.flush()


# Does: Checks for a conflicting active manager or creates the expected assignment. Called for each manager.
def _ensure_manager_assignment(
    session: Session, manager: User, department: SupportDepartment, admin: User
) -> None:
    existing_by_department = session.scalar(
        select(DepartmentManager).where(
            DepartmentManager.department_id == department.id,
            DepartmentManager.active.is_(True),
        )
    )
    existing_by_manager = session.scalar(
        select(DepartmentManager).where(
            DepartmentManager.manager_id == manager.id,
            DepartmentManager.active.is_(True),
        )
    )
    for existing in (existing_by_department, existing_by_manager):
        if existing is not None and (existing.manager_id != manager.id or existing.department_id != department.id):
            raise RuntimeError("Active manager assignment conflicts with the TechNova demo organization.")
    if existing_by_department is None and existing_by_manager is None:
        session.add(
            DepartmentManager(
                department_id=department.id,
                manager_id=manager.id,
                assigned_by=admin.id,
                active=True,
            )
        )
        session.flush()


# Does: Checks for a conflicting team assignment or creates the expected engineer membership. Called for each engineer.
def _ensure_membership(
    session: Session, engineer: User, department: SupportDepartment, admin: User
) -> None:
    existing = session.scalar(
        select(DepartmentMember).where(
            DepartmentMember.engineer_id == engineer.id,
            DepartmentMember.active.is_(True),
        )
    )
    if existing is not None:
        if existing.department_id != department.id:
            raise RuntimeError("Active department membership conflicts for {}.".format(engineer.email))
        return
    session.add(
        DepartmentMember(
            department_id=department.id,
            engineer_id=engineer.id,
            assigned_by=admin.id,
            active=True,
        )
    )
    session.flush()


# Does: Adds missing technical skill rows for an engineer. Called for each seeded engineer.
def _ensure_skills(session: Session, engineer: User, skills: Iterable[Tuple[str, str]]) -> None:
    for skill_name, proficiency in skills:
        existing = session.scalar(
            select(EngineerSkill).where(
                EngineerSkill.engineer_id == engineer.id,
                func.lower(EngineerSkill.skill_name) == skill_name.lower(),
            )
        )
        if existing is None:
            session.add(
                EngineerSkill(
                    engineer_id=engineer.id,
                    skill_name=skill_name,
                    proficiency=proficiency,
                )
            )
        elif existing.proficiency != proficiency:
            raise RuntimeError(
                "Existing demo skill proficiency conflicts for {}: {}.".format(engineer.email, skill_name)
            )
    session.flush()


# Does: Creates a missing pending application and preserves already-reviewed requests. Called for each seeded pending applicant.
def _ensure_pending_request(
    session: Session, item: dict, requester_role: Role, demo_password: str
) -> Tuple[bool, bool]:
    by_email = session.scalar(
        select(RegistrationRequest).where(func.lower(RegistrationRequest.email) == item["email"].lower())
    )
    by_username = session.scalar(
        select(RegistrationRequest).where(func.lower(RegistrationRequest.username) == item["username"].lower())
    )
    if by_email is not None or by_username is not None:
        if by_email is not None and by_username is not None and by_email.id != by_username.id:
            raise RuntimeError("Pending demo registration identity conflicts for {}.".format(item["email"]))
        existing = by_email or by_username
        if (
            existing.email.lower() != item["email"].lower()
            or existing.username.lower() != item["username"].lower()
            or existing.requested_role_id != requester_role.id
            or existing.reason != item["reason"]
            or (existing.status == "pending" and not verify_password(demo_password, existing.password_hash or ""))
        ):
            raise RuntimeError("Pending demo registration identity or credentials conflict with existing data: {}.".format(item["email"]))
        # Preserve its review status and password state if Admin already acted.
        return False, existing.status == "pending"

    account = session.scalar(select(User).where(func.lower(User.email) == item["email"].lower()))
    username_account = session.scalar(select(User).where(func.lower(User.username) == item["username"].lower()))
    if account is not None or username_account is not None:
        if account is not None and username_account is not None and account.id == username_account.id and account.role_id == requester_role.id:
            return False, False
        raise RuntimeError("Pending demo registration matches an existing account: {}.".format(item["email"]))

    session.add(
        RegistrationRequest(
            username=item["username"],
            email=item["email"],
            password_hash=hash_password(demo_password),
            requested_role_id=requester_role.id,
            reason=item["reason"],
            status="pending",
        )
    )
    session.flush()
    return True, True


# Does: Creates the original TechNova users and organization in a single SQLAlchemy transaction. Called by main.
def seed_demo_data() -> Dict[str, int]:
    _check_local_development()
    demo_password = os.environ["DEMO_SEED_PASSWORD"]
    summary = {
        "managers_created": 0,
        "engineers_created": 0,
        "requesters_created": 0,
        "pending_requests_created": 0,
        "pending_requests_still_pending": 0,
    }

    with SessionLocal.begin() as session:
        roles, _permissions = _ensure_roles_and_permissions(session)
        departments = _ensure_departments(session)
        admin = session.scalar(
            select(User)
            .join(Role, Role.id == User.role_id)
            .where(func.lower(Role.name).in_(["admin", "administrator"]), User.active.is_(True))
            .order_by(User.created_at.asc())
        )
        if admin is None:
            raise RuntimeError("An active Admin account is required to attribute demo department assignments.")

        managers: Dict[str, User] = {}
        for item in MANAGERS:
            manager, created = _ensure_user(session, item, roles["MANAGER"], demo_password)
            _ensure_profile(session, ManagerProfile, manager, item["employee_id"])
            _ensure_manager_assignment(session, manager, departments[item["department_code"]], admin)
            managers[item["department_code"]] = manager
            summary["managers_created"] += int(created)

        for item in ENGINEERS:
            engineer, created = _ensure_user(session, item, roles["ENGINEER"], demo_password)
            _ensure_profile(session, EngineerProfile, engineer, item["employee_id"])
            _ensure_membership(session, engineer, departments[item["department_code"]], admin)
            _ensure_skills(session, engineer, item["skills"])
            summary["engineers_created"] += int(created)

        for full_name, username, email, employee_id in REQUESTERS:
            item = {"name": full_name, "username": username, "email": email}
            requester, created = _ensure_user(session, item, roles["REQUESTER"], demo_password)
            _ensure_profile(session, RequesterProfile, requester, employee_id)
            summary["requesters_created"] += int(created)

        for item in PENDING_REQUESTS:
            created, pending = _ensure_pending_request(session, item, roles["REQUESTER"], demo_password)
            summary["pending_requests_created"] += int(created)
            summary["pending_requests_still_pending"] += int(pending)

    return summary


# Does: Runs the TechNova seeder and prints its result or failure. Called by the module entry point.
def main() -> int:
    try:
        summary = seed_demo_data()
    except Exception as error:
        print("Demo seed failed; transaction rolled back:", error, file=sys.stderr)
        return 1
    print("TechNova Solutions development data is ready.")
    for key, value in summary.items():
        print("{}: {}".format(key.replace("_", " "), value))
    print("Existing users, credentials, and non-demo records were preserved.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
