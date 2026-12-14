/**
 * Purpose: Collects requester details, loads active clients and projects, validates passwords, and submits an approval request.
 * Called by: Rendered for /register by App.jsx; API requests use frontend/src/api.js.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import './RegisterPage.css';

/** Does: Loads active clients and projects and displays the requester application form. Used by: Rendered at /register by App.jsx. */
export default function RegisterPage() {
  const [clients, setClients] = useState([]); const [projects, setProjects] = useState([]); const [clientId, setClientId] = useState('');
  const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api('/auth/clients').then(setClients).catch((err) => setError(err.message)); }, []);
  useEffect(() => { if (!clientId) { setProjects([]); return; } api(`/auth/projects?clientId=${encodeURIComponent(clientId)}`).then(setProjects).catch((err) => setError(err.message)); }, [clientId]);
  /** Does: Checks the username and matching passwords, then submits the requester application and selected project. Used by: Called by the registration form submit event. */
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    const data = new FormData(event.currentTarget); const username = String(data.get('username')).trim();
    const usernameLength = Array.from(username).length;
    if (usernameLength < 3 || usernameLength > 80) { setError(`Username length is ${usernameLength}; enter between 3 and 80 characters.`); setBusy(false); return; }
    if (data.get('password') !== data.get('confirmPassword')) { setError('Passwords do not match.'); setBusy(false); return; }
    try {
      const result = await api('/auth/register', { method: 'POST', body: { firstName: data.get('firstName'), lastName: data.get('lastName'), username, email: data.get('email'), password: data.get('password'), projectId: data.get('projectId'), reason: data.get('reason') } });
      setSuccess(result.message);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="auth-page register-page"><aside className="auth-aside"><div className="auth-brand"><span>S</span> Support IQ</div><div><h1>A better support workspace starts with you.</h1><p>Request an account and select the project you support.</p></div><p>Access is activated after an administrator reviews your request.</p></aside><main className="auth-card-wrap"><section className="auth-card"><h2>Request access</h2><p>Requester accounts are reviewed by an administrator.</p>{error && <div className="flash error" role="alert">{error}</div>}{success && <div className="flash success" role="status">{success}</div>}<form className="form-grid" onSubmit={submit}><div className="register-name-fields"><label className="field">First name<input name="firstName" maxLength="80" autoComplete="given-name" required /></label><label className="field">Last name<input name="lastName" maxLength="80" autoComplete="family-name" required /></label></div><label className="field">Username<input name="username" minLength="3" maxLength="80" autoComplete="username" required /><small>3 to 80 characters</small></label><label className="field">Email address<input type="email" name="email" maxLength="255" autoComplete="email" required /></label><label className="field">Password<input type="password" name="password" minLength="10" maxLength="200" autoComplete="new-password" required /><small>At least 10 characters</small></label><label className="field">Confirm password<input type="password" name="confirmPassword" minLength="10" maxLength="200" autoComplete="new-password" required /></label><label className="field">Client<select required value={clientId} onChange={(e) => { setClientId(e.target.value); }}><option value="">{clients.length ? 'Select a client' : 'No active clients available'}</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><label className="field">Project<select name="projectId" required disabled={!clientId || !projects.length} defaultValue=""><option value="">{!clientId ? 'Select a client first' : projects.length ? 'Select an active project' : 'No active projects available'}</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label className="field">Why do you need access?<textarea name="reason" minLength="10" maxLength="1000" required placeholder="Tell the administrator why you need access." /></label><button className="primary" disabled={busy || !clients.length || Boolean(success)}>{busy ? 'Submitting…' : 'Submit request'}</button></form><div className="auth-foot">Already approved? <Link to="/login">Sign in</Link></div></section></main></div>;
}
