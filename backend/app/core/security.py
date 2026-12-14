"""Purpose: Hashes passwords with bcrypt and checks passwords against stored bcrypt hashes.

Called by: Imported by Python authentication or seeding code.
"""
import bcrypt


# Does: Generates a salted bcrypt password hash. Used by account seeding before credentials are inserted.
def hash_password(password: str) -> str:
    """Hash a password in the same standard bcrypt format used by bcryptjs."""
    encoded = password.encode("utf-8")
    if not encoded:
        raise ValueError("Password must not be empty.")
    if len(encoded) > 72:
        raise ValueError("Bcrypt passwords must be no more than 72 UTF-8 bytes.")
    return bcrypt.hashpw(encoded, bcrypt.gensalt(rounds=12)).decode("ascii")


# Does: Checks an entered password against a bcrypt hash. Used by Python authentication code when that flow is added.
def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("ascii"))
    except (ValueError, UnicodeEncodeError):
        return False
