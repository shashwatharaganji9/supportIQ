<!-- Purpose: Documents the existing TechNova development seed data and its safe local setup. Read before running the original Python demo seeder. -->

# TechNova Solutions demo data (development only)

This seed dataset is fictional. It is for local development and demonstrations only. The seeder requires `APP_ENV=development` or `APP_ENV=local`, a PostgreSQL URL whose host is `localhost`, `127.0.0.1`, or `::1`, and `DEMO_SEED_PASSWORD` with at least 12 characters. Do not run it against a shared or production database.

## Prepare and run

From the `backend` directory, copy `.env.example` to `.env` if needed. Keep the existing database and JWT settings, then set:

```dotenv
APP_ENV=development
DEMO_SEED_PASSWORD=TechNovaDemo!2026
```

Install the Python dependencies into the project virtual environment, apply pending migrations, and run the seed:

```powershell
py -3.9 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m app.migrate
.\.venv\Scripts\python -m app.seed
```

Start FastAPI with `\.venv\Scripts\python -m app` when you want to use its health endpoint and API docs.

## Demo sign-in

All created demo users use the password configured by `DEMO_SEED_PASSWORD`; the example above is `TechNovaDemo!2026`. The existing administrator account and its password are not changed. Sign in to the current UI with the existing `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`.

| Role | Demo login emails |
| --- | --- |
| Manager | `rahul.sharma@technova.example`, `priya.nair@technova.example`, `arjun.rao@technova.example`, `sneha.reddy@technova.example` |
| Engineer | `ananya.desai@technova.example`, `vikram.patel@technova.example`, `meera.iyer@technova.example`, `kavya.menon@technova.example`, `dev.malhotra@technova.example`, `ishita.bose@technova.example`, `sahil.verma@technova.example`, `nisha.kulkarni@technova.example`, `rohan.das@technova.example`, `aditi.sinha@technova.example`, `kabir.joshi@technova.example`, `tara.pillai@technova.example` |
| Requester | `neha.gupta@technova.example`, `aditya.kulkarni@technova.example`, `pooja.shah@technova.example`, `karthik.srinivasan@technova.example`, `simran.kaur@technova.example`, `manav.bhatia@technova.example`, `aarohi.chawla@technova.example`, `ritesh.anand@technova.example`, `diya.thomas@technova.example`, `yash.agarwal@technova.example` |

Two pending registration requests are also created: `riya.kapoor.pending@technova.example` and `karan.mehta.pending@technova.example`. They are request records, not login accounts, until an administrator approves them.

The script only creates missing demo identities and relationships. It does not update an existing password, reactivate a disabled account, overwrite profile details, or reset a reviewed registration request. Any conflicting demo email, username, employee ID, department assignment, or skill causes the transaction to stop and roll back. Passwords are hashed with bcrypt; plaintext is never written to PostgreSQL.

## Current UI limitation

The current React UI still talks to the Express API, and the FastAPI service currently exposes only health and service-info endpoints. The seeded organizational rows can be inspected in PostgreSQL, but role-specific department visibility and manager team actions cannot be verified in the UI until the FastAPI organization endpoints and dashboard pages are implemented.
