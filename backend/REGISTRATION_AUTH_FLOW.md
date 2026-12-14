<!-- Purpose: Explains requester registration, Admin approval, password hashing, login, and JWT handling. Read by developers tracing the current React-to-Express authentication flow. -->

# SupportIQ Registration and Authentication Flow

This guide describes the current application flow. The React frontend sends registration and login requests to the Express API on port `3000`. FastAPI is also present in the repository, but it does not currently handle this flow.

## Main pieces involved

- [RegisterPage.jsx](../frontend/src/pages/RegisterPage.jsx) and [LoginPage.jsx](../frontend/src/pages/LoginPage.jsx) collect the form values in the browser.
- [api.js](../frontend/src/api.js) sends the HTTP requests and adds the JWT to protected requests.
- [server.js](src/server.js) parses JSON requests and mounts the Express route modules.
- [auth.js](src/routes/auth.js) handles public client/project lookups, registration, login, and session restoration.
- [registrationRequests.js](src/routes/registrationRequests.js) handles Admin approval and rejection.
- [middleware/auth.js](src/middleware/auth.js) verifies JWTs and checks permissions on protected endpoints.
- [AuthContext.jsx](../frontend/src/AuthContext.jsx) stores the browser session and exposes sign-in/sign-out to React components.

## Registration form to the database

1. The person enters their first name, last name, username, email, password, confirmation, client, project, and reason in `RegisterPage.jsx`. The browser checks required fields, username length, and that the two password entries match.
2. The page calls `api('/auth/register', ...)`. The password is included in the JSON request body so the backend can hash it. The browser does **not** hash it. During local development this request goes to `http://localhost:3000/api/auth/register` and does not need a JWT because registration is public.
3. `server.js` uses Express JSON middleware to parse the request body. The `/api/auth` router sends `/register` to the registration handler in `auth.js`.
4. The handler validates the values, sets the role to `REQUESTER` on the server, checks that the project and its client are active, and checks for duplicate users or pending requests.
5. The handler runs `bcrypt.hash(password, 12)`. Bcrypt generates a salt and stores the salt, work factor, and derived hash together in the resulting string. The original password is not recoverable from that value.
6. The backend inserts the bcrypt result into `registration_requests.password_hash`, along with the application fields and `pending` status. PostgreSQL receives the hash; it does not receive a plaintext password column value.

The password necessarily exists briefly in the submitted request and backend process so it can be checked and hashed. It should not be written to logs. Production deployments must send this request over HTTPS so the password is encrypted while it travels across the network.

## Admin approval and where the password hash goes

1. An Admin opens Requests in the React app. `RequestsPage.jsx` sends `POST /api/registration-requests/:id/approve` through `api.js`; the existing Admin JWT is attached.
2. `registrationRequests.js` verifies the JWT and requires the `registration_requests.review` permission. It starts a database transaction and locks the selected request row with `FOR UPDATE` so two reviews cannot approve it at the same time.
3. The backend inserts the account into `users`, copying `registration_requests.password_hash` into `users.password_hash`. It copies the already-hashed value; it does not hash a hash or need the original password.
4. The database's role-profile trigger creates the requester profile. The API also creates the selected row in `requester_projects`.
5. In the same transaction, the request becomes `approved`, its temporary `password_hash` is set to `NULL`, and reviewer/time details are recorded. The new `users.password_hash` remains for future login comparison.

If an Admin rejects the request, the request is marked `rejected` and its pending password hash is cleared. If approval fails before commit, the transaction rolls back so the account, association, and approval do not get partially saved.

The Admin user-creation path is separate: [users.js](src/routes/users.js) runs `bcrypt.hash(password, 12)` before inserting directly into `users.password_hash`.

## Login form to a JWT

1. The person enters an email and password in `LoginPage.jsx` and clicks **Sign in**. The form handler sends both values to `POST /api/auth/login` through `api.js`. This public login request does not have a JWT yet.
2. The `/login` handler in `auth.js` finds the user by email and reads its stored `users.password_hash` for the comparison. It rejects missing or disabled users.
3. `bcrypt.compare(enteredPassword, storedHash)` hashes the entered value using the salt and cost information inside the stored bcrypt string, then checks whether the result matches. The entered password is never saved during login.
4. If the comparison succeeds, the backend loads the permission keys for the user's role. It signs a JWT with `jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '8h' })`. The payload contains the user's ID in `sub`; the password and password hash are not put in the JWT.
5. A JWT has a header, payload, and signature. The payload is encoded, not encrypted, so clients can read it. The signature lets the backend detect whether the token was altered. `JWT_SECRET` must be kept private and set to a strong secret in the backend environment.
6. Before returning the response, `auth.js` removes `password_hash` from the user object. It returns the token, safe user information, and permission keys. If the password comparison fails, the API returns `401` and no token.

## JWT use after login

1. `LoginPage.jsx` passes a successful response to `signIn()` from `AuthContext.jsx`.
2. `signIn()` writes the token to browser `localStorage` under `support-iq-token` and stores the user and permission list in React state. The UI uses that state to display the account and filter available navigation links.
3. If the browser reloads, `AuthProvider` reads the saved token and calls `/api/auth/me`. That endpoint verifies the token, reloads the active user and permissions from PostgreSQL, and restores the React session. If no token is saved, the app remains signed out.
4. For later requests, `api.js` reads the token from `localStorage` and sends `Authorization: Bearer <token>`. The login and registration endpoints are exceptions because they are used before authentication.
5. Protected Express routes run `auth()` from [middleware/auth.js](src/middleware/auth.js). It extracts the bearer token and calls `jwt.verify()` with `JWT_SECRET`. This checks the signature and expiration. Missing, invalid, or expired tokens receive `401`.
6. The token's `sub` identifies the user. For `/api/auth/me`, the backend reloads the active user and current permissions from PostgreSQL. For endpoints requiring a particular capability, `requirePermission()` checks the user's active status and role-to-permission mapping in the database. The JWT proves identity; the database permission check decides whether that action is allowed.
7. If a protected API request returns `401`, `api.js` removes the stored token and dispatches an unauthorized event. `AuthContext.jsx` clears the session. The shared layout's Sign out button also clears both the token and session.

The current token lifetime is eight hours and there is no refresh-token flow. Once it expires, the person signs in again to receive a new token. Because this application currently stores the JWT in `localStorage`, frontend JavaScript can read it; a production security review may choose an HttpOnly, Secure, SameSite cookie design instead.

## End-to-end summary

```text
Registration form
  -> POST /api/auth/register (no JWT)
  -> bcrypt.hash(password, 12)
  -> registration_requests.password_hash (pending)
  -> Admin approves
  -> copy hash to users.password_hash; create project association; clear request hash

Login form
  -> POST /api/auth/login (no JWT)
  -> bcrypt.compare(entered password, users.password_hash)
  -> JWT signed with JWT_SECRET; expires in 8 hours
  -> AuthContext stores JWT in localStorage
  -> api.js sends Bearer JWT on protected requests
  -> auth middleware verifies signature/expiry; permission middleware checks PostgreSQL
```

## Current registration flow

When someone opens the registration page, the frontend loads active clients. After the person chooses a client, it loads that client's active projects.

1. [RegisterPage.jsx](../frontend/src/pages/RegisterPage.jsx) displays the registration form. It checks that the password and confirmation match, then sends the first name, last name, username, email, password, project ID, and access reason to `/api/auth/register`.
2. [api.js](../frontend/src/api.js) sends the request to the backend. The URL comes from `VITE_API_URL`, or defaults to `http://localhost:3000/api`. Registration is public, so the request does not include a JWT.
3. [auth.js](src/routes/auth.js) validates the input and checks that the selected project and client are active. The server assigns the `REQUESTER` role; the visitor cannot select an Admin, Manager, or Engineer role.
4. The backend hashes the password with `bcrypt.hash(password, 12)` and stores the **hash**, not the original password, in `registration_requests.password_hash`. The request has `pending` status and keeps the selected project. There is no user account yet, so the applicant cannot sign in.

After submission, the registration page displays the confirmation message returned by the backend.

## What happens when an Admin approves

1. [RequestsPage.jsx](../frontend/src/pages/RequestsPage.jsx) sends an approval request to `/api/registration-requests/:id/approve`.
2. [registrationRequests.js](src/routes/registrationRequests.js) checks that the signed-in Admin has permission to review registration requests.
3. The backend copies the saved password hash into the new `users` row. It does not retrieve or store the original password.
4. It creates the requester's project association, marks the registration request approved, and clears the temporary password hash from the request record.

## What happens when the approved user signs in

1. [LoginPage.jsx](../frontend/src/pages/LoginPage.jsx) sends the email and password to `/api/auth/login`.
2. [auth.js](src/routes/auth.js) looks up the account, checks that it is active, and compares the entered password with the stored hash using `bcrypt.compare(...)`.
3. If the password matches, the backend signs a JWT using `JWT_SECRET`. The token identifies the user and expires after eight hours. The response also includes user information and permissions. A failed login does not issue a token.
4. [AuthContext.jsx](../frontend/src/AuthContext.jsx) stores the token in `localStorage` and keeps the user session in React state.
5. On later API calls, [api.js](../frontend/src/api.js) reads the token and sends it in the `Authorization: Bearer ...` header.
6. [auth.js middleware](src/middleware/auth.js) verifies the JWT on protected requests. Permission middleware then checks whether the user's role grants access to the requested action.

If the token is expired or invalid, the backend rejects the protected request. The frontend clears the saved session and requires the user to sign in again.

## Password and token summary

The password is sent to the backend during registration, hashed there with bcrypt, and only the hash is saved. During login, bcrypt compares the entered password with the stored hash. After a successful login, the backend issues a JWT. The JWT is separate from the password and is sent with later protected API requests to identify the signed-in user.
