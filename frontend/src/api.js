/**
 * Purpose: Shared fetch helper that sends API requests, attaches the saved JWT, and handles API errors.
 * Called by: Imported by frontend pages and AuthContext for backend communication.
 */
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export const TOKEN_KEY = 'support-iq-token';

/** Does: Sends a fetch request to the configured API, adds the saved JWT when present, parses JSON, and raises readable errors. Used by: Used by login, registration, dashboard, and Admin pages. */
export async function api(path, options = {}) {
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
    response = await fetch(`${API_BASE}${path}`, { ...options, headers, body });
  } catch {
    throw new Error('Cannot reach the API. Check that the backend is running on port 3000.');
  }
  if (response.status === 204) return null;
  let data = {};
  try { data = await response.json(); } catch { /* Response has no JSON body. */ }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('supportiq:unauthorized'));
    }
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  return data;
}
