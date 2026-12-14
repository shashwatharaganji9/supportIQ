<!-- Purpose: Documents workbook backfill setup, command, credentials source, and manager conflict. Read before running seed_database.py. -->

# Development workbook backfill

`seed_database.py` imports the fictional data from `SupportIQ_Demo_Users_and_Projects.xlsx`. It uses SQLAlchemy, hashes each workbook password with the existing bcrypt security helper, and wraps the import in one transaction. It is limited to `APP_ENV=development` or `local` and a PostgreSQL host on localhost. Existing users and passwords are never updated.

From `backend`, install the Python requirements and run the migration before importing:

```powershell
py -3.9 -m pip install -r requirements.txt
npm run db:migrate
py -3.9 scripts/seed_database.py "C:\Users\HP\Downloads\SupportIQ_Demo_Users_and_Projects.xlsx"
```

Set `APP_ENV=development` in the local `backend/.env` before running the script. The script verifies this setting and the database host before opening a transaction.

The workbook is the source of demo sign-in usernames, emails, and per-account passwords. Use its **Demo Login Accounts** sheet for those values; the script never prints passwords or stores plaintext credentials in PostgreSQL. Keep this workbook and any local credential notes out of source control.

The import stops and rolls back if a workbook identity, department assignment, client, project, or skill conflicts with existing records. The current development database already has one active manager assigned to each of the four support departments. The workbook has different manager account identities for those departments, so its manager assignments cannot be imported without an explicit decision to replace or reassign the existing managers. Resolve that organizational conflict before rerunning the full import; the script will not move managers automatically.

The migration creates clients, projects, and requester-project associations additively. Pending requester project selections are stored on their registration request and become active associations only after Admin approval.
