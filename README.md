<!-- Purpose: Main project guide with setup, startup, and architecture instructions. Read directly by developers before running SupportIQ. -->

# Support IQ

Support IQ is an IT support application with a PostgreSQL database and React frontend written in JSX with page-specific CSS. Express continues to handle sign-in and the existing administration pages. FastAPI handles the first ticket workflow and verifies the same JWT issued by Express.

## Start in development

1. Start PostgreSQL and make sure the configured database exists. Set `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `WEB_ORIGIN` in `backend/.env`.
2. To keep using the current UI and API, start the existing Express backend in the first terminal:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

   This applies pending SQL migrations, seeds the legacy Administrator/Requester roles, and starts the existing API at `http://localhost:3000`.
3. Start the new FastAPI service in a separate terminal:

   ```powershell
   cd backend
   py -3.9 -m venv .venv
   .\.venv\Scripts\python -m pip install -r requirements.txt
   .\.venv\Scripts\python -m app
   ```

   FastAPI applies the same pending SQL migrations and serves its API at `http://localhost:8000`, including requester ticket endpoints and interactive API docs at `http://localhost:8000/docs`.
4. In another terminal, start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:4200`. Vite serves the React app. Sign-in and administration requests go to `http://localhost:3000/api`; ticket requests go to `http://localhost:8000/api`. Set `VITE_API_URL` or `VITE_FASTAPI_URL` in the frontend environment to override these defaults.

Use the configured `ADMIN_EMAIL` and `ADMIN_PASSWORD` to sign in through the existing Express API. Applicants can request a self-service role by submitting a username, email, password, and reason. Only approved requests create accounts that can sign in.

For the TechNova Solutions sample organization, configure `APP_ENV=development` and `DEMO_SEED_PASSWORD` in the local `backend/.env`. From `backend`, run `\.venv\Scripts\python -m app.migrate` and then `\.venv\Scripts\python -m app.seed`. The seeder is documented in [backend/DEV_DEMO_DATA.md](backend/DEV_DEMO_DATA.md); it refuses non-development environments and non-local database hosts.

The Phase 1 ticket flow requires the signed-in Requester to be linked to an active project. Admins can configure clients, projects, and requester project access in the existing Clients and Projects pages. New tickets start as `NOT_STARTED`, unassigned, and without a complexity estimate; Manager review and Engineer assignment are later phases.

## Production build

```powershell
cd frontend
npm run build
cd ../backend
npm start
```

The backend serves the compiled frontend from `frontend/dist` along with the API.

## Debugging

The backend console logs each HTTP method, path, status code, and duration. Registration validation and API errors also log diagnostic details. Passwords and request bodies are not logged. Frontend API errors are displayed on the page and backend diagnostics appear in the backend terminal.

## Project structure

- `backend/src/routes/`: existing Express API routes and database queries.
- `backend/app/`: new FastAPI service, SQLAlchemy models, configuration, and shared migration runner.
- `backend/migrations/`: ordered PostgreSQL migrations applied automatically at backend startup.
- `frontend/src/pages/`: separate JSX and CSS files for login, registration, administration, and the requester ticket form, list, and detail views.
- `frontend/src/components/`: shared React layout and UI behavior.
"# supportIQ" 
