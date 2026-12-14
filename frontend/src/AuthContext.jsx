/**
 * Purpose: Stores the signed-in user session and exposes login, logout, and current-session helpers.
 * Called by: Mounted around the app by main.jsx; pages read it through useAuth.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, TOKEN_KEY } from './api';

const AuthContext = createContext(null);
/** Does: Restores a saved session on page load and exposes sign-in and sign-out actions to descendants. Used by: Mounted around App by main.jsx. */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  // This effect callback restores a saved JWT session and subscribes to expired-session events on mount.
  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    api('/auth/me').then((value) => { if (active) setSession(value); })
      .catch(() => { localStorage.removeItem(TOKEN_KEY); if (active) setSession(null); })
      .finally(() => { if (active) setLoading(false); });
    /** Handles a global unauthorized event by clearing the current session. Registered with window below. */
    const onUnauthorized = () => { setSession(null); setLoading(false); };
    window.addEventListener('supportiq:unauthorized', onUnauthorized);
    // This cleanup callback prevents state updates and removes the listener when the provider unmounts.
    return () => { active = false; window.removeEventListener('supportiq:unauthorized', onUnauthorized); };
  }, []);
  // This memo callback creates the stable session actions that context exposes to components.
  const value = useMemo(() => ({
    session, loading,
    /** Saves the token and user session after the login endpoint succeeds. Called by LoginPage. */
    signIn(result) { localStorage.setItem(TOKEN_KEY, result.token); setSession({ user: result.user, permissions: result.permissions }); },
    /** Removes the saved token and clears the session. Called by the shared Sign out button. */
    signOut() { localStorage.removeItem(TOKEN_KEY); setSession(null); }
  }), [session, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
/** Does: Returns the current session and authentication actions from React context. Used by: Used by the route guard, shared layout, and pages that need user or permission data. */
export function useAuth() { return useContext(AuthContext); }
