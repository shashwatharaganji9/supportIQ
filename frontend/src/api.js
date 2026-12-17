/**
 * Purpose: Shared fetch helper that sends API requests, attaches the saved JWT, and handles API errors.
 * Called by: Imported by frontend pages and AuthContext for backend communication.
 */
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const FASTAPI_BASE = `${import.meta.env.VITE_FASTAPI_URL || 'http://localhost:8000'}/api`;
export const TOKEN_KEY = 'support-iq-token';

/** Sends a request to one API base and handles JSON, JWT headers, expired sessions, and readable errors. */
async function sendRequest(base, path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  let body = options.body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(`${base}${path}`, { ...options, headers, body });
  } catch {
    throw new Error(`Cannot reach the API at ${base}. Check that the matching backend service is running.`);
  }
  if (response.status === 204) return null;
  let data = {};
  try { data = await response.json(); } catch { /* Response has no JSON body. */ }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('supportiq:unauthorized'));
    }
    const detail = typeof data.detail === 'string' ? data.detail : null;
    throw new Error(data.error || detail || `Request failed (${response.status}).`);
  }
  return data;
}

/** Sends requests to the current Express API. Used by existing account, role, and Admin pages. */
export function api(path, options = {}) {
  return sendRequest(API_BASE, path, options);
}

/** Sends ticket requests to FastAPI using the same JWT saved by Express login. Used by ticket pages. */
export function ticketApi(path, options = {}) {
  return sendRequest(FASTAPI_BASE, path, options);
}
