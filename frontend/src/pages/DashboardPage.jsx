/**
 * Purpose: Shows the signed-in user welcome message and permission-aware workspace summary.
 * Called by: Rendered for /dashboard by App.jsx.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import './DashboardPage.css';

/** Does: Loads the counts the signed-in user is permitted to see and displays dashboard links. Used by: Rendered at /dashboard by App.jsx. */
export default function DashboardPage() {
  const { session } = useAuth(); const [stats, setStats] = useState({ users: null, roles: null, requests: null }); const [error, setError] = useState('');
  // This effect callback requests only the dashboard counts allowed by the signed-in user's permissions.
  useEffect(() => {
    const permissions = session?.permissions || [];
    Promise.all([
      permissions.includes('users.read') ? api('/users').then((v) => ['users', v.length]) : Promise.resolve(null),
      permissions.includes('roles.read') ? api('/roles').then((v) => ['roles', v.length]) : Promise.resolve(null),
      permissions.includes('registration_requests.read') ? api('/registration-requests').then((v) => ['requests', v.filter((r) => r.status === 'pending').length]) : Promise.resolve(null)
    ]).then((values) => setStats((old) => Object.fromEntries([...Object.entries(old), ...values.filter(Boolean)]))).catch((err) => setError(err.message));
  }, [session]);
  return <div className="dashboard-page"><div className="page-heading"><div><h1>Good to see you, {session?.user.name}</h1><p>Here’s a quick look at your Support IQ workspace.</p></div></div>{error && <div className="flash error">{error}</div>}<div className="stat-grid">{[['Active users', stats.users, 'users'], ['Roles', stats.roles, 'roles'], ['Requests awaiting review', stats.requests, 'requests']].filter(([, , key]) => key === 'requests' ? session?.permissions.includes('registration_requests.read') : session?.permissions.includes(`${key}.read`)).map(([label, value]) => <article className="stat-card" key={label}><span>{label}</span><strong>{value ?? '—'}</strong></article>)}</div><section className="panel"><div className="panel-heading"><h2>Workspace access</h2></div><p className="muted">Use the navigation to manage the workspace features available to your account.</p><div className="quick-links">{[['/roles','Manage roles','roles.read'],['/permissions','Review permissions','permissions.read'],['/users','Manage users','users.read'],['/requests','Review requests','registration_requests.read'],['/my-tickets','View my tickets','tickets.read'],['/tickets/new','Raise a ticket','tickets.create']].filter(([, ,p]) => session?.permissions.includes(p)).map(([path,label]) => <Link key={path} to={path}>{label}<span>›</span></Link>)}</div></section></div>;
}
