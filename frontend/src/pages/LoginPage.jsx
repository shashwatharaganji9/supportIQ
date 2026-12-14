/**
 * Purpose: Collects login credentials, calls the login API, and stores the returned session.
 * Called by: Rendered for /login by App.jsx when no user session exists.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import './LoginPage.css';

/** Does: Displays the email/password form and shows sign-in errors. Used by: Rendered at /login when there is no active session. */
export default function LoginPage() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();
  /** Does: Sends the credentials to the login endpoint and stores the returned JWT session through AuthContext. Used by: Called by the sign-in form submit event. */
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    const data = new FormData(event.currentTarget);
    try { const result = await api('/auth/login', { method: 'POST', body: { email: data.get('email'), password: data.get('password') } }); signIn(result); navigate('/dashboard'); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="auth-page login-page"><aside className="auth-aside"><div className="auth-brand"><span>S</span> Support IQ</div><div><h1>Make IT support feel effortless.</h1><p>One clear place to manage access and keep your support workspace moving.</p></div><blockquote>“The fastest way to get help is knowing exactly where to start.”</blockquote></aside><main className="auth-card-wrap"><section className="auth-card"><h2>Welcome back</h2><p>Sign in to your Support IQ workspace.</p>{error && <div className="flash error" role="alert">{error}</div>}<form className="form-grid" onSubmit={submit}><label className="field">Email address<input type="email" name="email" autoComplete="username" required /></label><label className="field">Password<input type="password" name="password" autoComplete="current-password" required /></label><button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form><div className="auth-foot">Need an account? <Link to="/register">Request access</Link></div></section></main></div>;
}
