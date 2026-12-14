import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import './RegisterPage.css';

export default function RegisterPage() {
  const [roles, setRoles] = useState([]); const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api('/auth/registration-roles').then(setRoles).catch((err) => setError(err.message)); }, []);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    const data = new FormData(event.currentTarget); const username = String(data.get('username')).trim();
    const usernameLength = Array.from(username).length;
    if (usernameLength < 3 || usernameLength > 80) { setError(`Username length is ${usernameLength}; enter between 3 and 80 characters.`); setBusy(false); return; }
    try {
      const result = await api('/auth/register', { method: 'POST', body: { username, email: data.get('email'), password: data.get('password'), roleId: data.get('roleId'), reason: data.get('reason') } });
      setSuccess(result.message);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="auth-page register-page"><aside className="auth-aside"><div className="auth-brand"><span>S</span> Support IQ</div><div><h1>A better support workspace starts with you.</h1><p>Request an account and tell your administrator what access you need.</p></div><p>Access is activated after an administrator reviews your request.</p></aside><main className="auth-card-wrap"><section className="auth-card"><h2>Request access</h2><p>Fill in your details and choose the role you need.</p>{error && <div className="flash error" role="alert">{error}</div>}{success && <div className="flash success" role="status">{success}</div>}<form className="form-grid" onSubmit={submit}><label className="field">Username<input name="username" minLength="3" maxLength="80" autoComplete="username" required /><small>3 to 80 characters</small></label><label className="field">Email address<input type="email" name="email" maxLength="255" autoComplete="email" required /></label><label className="field">Password<input type="password" name="password" minLength="10" maxLength="200" autoComplete="new-password" required /><small>At least 10 characters</small></label><label className="field">Requested role<select name="roleId" required defaultValue=""><option value="" disabled>{roles.length ? 'Choose a role' : 'No requestable roles available'}</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="field">Why do you need access?<textarea name="reason" minLength="10" maxLength="1000" required placeholder="Share what you need to do in Support IQ." /></label><button className="primary" disabled={busy || !roles.length || Boolean(success)}>{busy ? 'Submitting…' : 'Submit request'}</button></form><div className="auth-foot">Already approved? <Link to="/login">Sign in</Link></div></section></main></div>;
}
