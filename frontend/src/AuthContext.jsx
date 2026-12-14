import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, TOKEN_KEY } from './api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    api('/auth/me').then((value) => { if (active) setSession(value); })
      .catch(() => { localStorage.removeItem(TOKEN_KEY); if (active) setSession(null); })
      .finally(() => { if (active) setLoading(false); });
    const onUnauthorized = () => { setSession(null); setLoading(false); };
    window.addEventListener('supportiq:unauthorized', onUnauthorized);
    return () => { active = false; window.removeEventListener('supportiq:unauthorized', onUnauthorized); };
  }, []);
  const value = useMemo(() => ({
    session, loading,
    signIn(result) { localStorage.setItem(TOKEN_KEY, result.token); setSession({ user: result.user, permissions: result.permissions }); },
    signOut() { localStorage.removeItem(TOKEN_KEY); setSession(null); }
  }), [session, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }
