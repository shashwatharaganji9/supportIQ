/**
 * Purpose: Lists and edits accounts, deduplicates role choices, and filters users by name, role, status, client, or project.
 * Called by: Rendered for /users by App.jsx and communicates with user, role, client, and project APIs.
 */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import useFlash from '../components/useFlash';
import './UsersPage.css';

const blank = { firstName: '', lastName: '', username: '', email: '', password: '', roleId: '', active: true };
const legacyRoleAliases = { ADMINISTRATOR: 'ADMIN' };
const builtInRoleOrder = ['ADMIN', 'MANAGER', 'ENGINEER', 'REQUESTER'];

/** Does: Normalizes role labels, collapses duplicate labels, and sorts the built-in roles first. Used by: Called after the roles endpoint returns data for the Users page. */
function uniqueRoles(roleRows) {
  const unique = new Map();
  for (const role of roleRows) {
    const normalizedName = role.name.trim().toUpperCase();
    const displayName = legacyRoleAliases[normalizedName] || normalizedName;
    const existing = unique.get(displayName);
    const candidate = { ...role, displayName };
    if (!existing || role.name === displayName) unique.set(displayName, candidate);
  }
  return [...unique.values()].sort((a, b) => {
    const aOrder = builtInRoleOrder.indexOf(a.displayName);
    const bOrder = builtInRoleOrder.indexOf(b.displayName);
    if (aOrder < 0 && bOrder < 0) return a.displayName.localeCompare(b.displayName);
    if (aOrder < 0) return 1;
    if (bOrder < 0) return -1;
    return aOrder - bOrder;
  });
}

/** Does: Loads accounts, roles, clients, and projects and displays user filters and account actions. Used by: Rendered at /users by App.jsx. */
export default function UsersPage() {
  const canWrite = useAuth().session?.permissions.includes('users.write');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({ search: '', role: '', status: '', client: '', project: '' });
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [flash, show] = useFlash();
  const [busy, setBusy] = useState(false);

  /** Does: Reloads the current account list from the backend. Used by: Called on page load and after create, update, or delete. */
  async function loadUsers() {
    setUsers(await api('/users'));
  }

  useEffect(() => {
    Promise.all([api('/users'), api('/roles'), api('/clients'), api('/projects')])
      .then(([userRows, roleRows, clientRows, projectRows]) => {
        setUsers(userRows);
        setRoles(uniqueRoles(roleRows));
        setClients(clientRows);
        setProjects(projectRows);
      })
      .catch((error) => show(error.message, 'error'));
  }, []);

  /** Does: Copies the selected account fields into the edit form. Used by: Called by that account row's Edit button. */
  function edit(user) {
    setEditing(user.id);
    setForm({ firstName: user.firstName || '', lastName: user.lastName || '', username: user.username || user.name, email: user.email, password: '', roleId: String(user.roleId), active: user.active });
  }

  /** Does: Clears the user form and leaves edit mode. Used by: Called after save or Cancel. */
  function reset() {
    setEditing(null);
    setForm(blank);
  }

  /** Does: Creates or updates an account and reloads the user table. Used by: Called when the user form is submitted. */
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    const payload = { ...form };
    if (editing && !payload.password) delete payload.password;
    try {
      await api(editing ? `/users/${editing}` : '/users', {
        method: editing ? 'PUT' : 'POST',
        body: payload
      });
      reset();
      await loadUsers();
      show('User saved.');
    } catch (error) {
      show(error.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  /** Does: Confirms and deletes the selected account, then reloads the table. Used by: Called by that account row's Delete button. */
  async function remove(user) {
    if (!window.confirm(`Delete ${user.name}?`)) return;
    try {
      await api(`/users/${user.id}`, { method: 'DELETE' });
      await loadUsers();
      show('User deleted.');
    } catch (error) {
      show(error.message, 'error');
    }
  }

  return (
    <div className="users-page">
      <div className="page-heading">
        <div><h1>Users</h1><p>Manage Support IQ accounts and their role access.</p></div>
      </div>
      {flash && <div className={`flash ${flash.type}`}>{flash.message}</div>}
      {canWrite && (
        <section className="panel user-form-panel">
          <div className="panel-heading"><h2>{editing ? 'Edit user' : 'Add a user'}</h2></div>
          <form className="user-form-grid" onSubmit={save}>
            <label className="field">First name<input required maxLength="80" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label>
            <label className="field">Last name<input required maxLength="80" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label>
            <label className="field">Username
              <input required minLength="3" maxLength="80" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} />
            </label>
            <label className="field">Email
              <input type="email" required maxLength="255" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </label>
            <label className="field">{editing ? 'New password (optional)' : 'Password'}
              <input type="password" minLength="10" required={!editing} placeholder={editing ? 'Leave blank to keep current' : 'At least 10 characters'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
            </label>
            <label className="field">Role
              <select required value={form.roleId} onChange={(event) => setForm({ ...form, roleId: event.target.value })}>
                <option value="" disabled>Choose a role</option>
                {roles.map((role) => <option key={role.id} value={role.id}>{role.displayName}</option>)}
              </select>
            </label>
            {editing && <label className="checkbox-line"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Active account</label>}
            <div className="form-actions">
              <button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save user' : 'Create user'}</button>
              {editing && <button type="button" className="outline" onClick={reset}>Cancel</button>}
            </div>
          </form>
        </section>
      )}
      <section className="panel users-table-panel">
        <div className="panel-heading"><h2>Accounts</h2><span className="muted">{users.length} users</span></div>
        <div className="user-filters">
          <label className="field">Search<input placeholder="Name, username, or email" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /></label>
          <label className="field">Role<select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}><option value="">All roles</option>{roles.map((role) => <option key={role.id} value={role.displayName}>{role.displayName}</option>)}</select></label>
          <label className="field">Status<select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="DISABLED">Disabled</option></select></label>
          <label className="field">Client<select value={filters.client} onChange={(e) => setFilters({ ...filters, client: e.target.value })}><option value="">All clients</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
          <label className="field">Project<select value={filters.project} onChange={(e) => setFilters({ ...filters, project: e.target.value })}><option value="">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>First name</th><th>Last name</th><th>Username</th><th>Email</th><th>Role</th><th>Client</th><th>Project</th><th>Status</th><th>Created</th>{canWrite && <th>Actions</th>}</tr></thead>
            <tbody>{users.filter((user) => {
              const search = filters.search.trim().toLowerCase();
              return (!search || [user.fullName, user.username, user.email].some((v) => String(v || '').toLowerCase().includes(search)))
                && (!filters.role || user.roleName === filters.role)
                && (!filters.status || user.status === filters.status)
                && (!filters.client || user.clientIds?.includes(Number(filters.client)))
                && (!filters.project || user.projectIds?.includes(Number(filters.project)));
            }).map((user) => (
              <tr key={user.id}>
                <td>{user.firstName || '—'}</td><td>{user.lastName || '—'}</td><td><b>{user.username || user.name}</b></td><td>{user.email}</td><td><span className="badge">{user.roleName}</span></td><td>{user.clientName || '—'}</td><td>{user.projectName || '—'}</td><td>{user.active ? 'Active' : 'Disabled'}</td><td>{new Date(user.createdAt).toLocaleDateString()}</td>
                {canWrite && <td><div className="button-row"><button className="outline" onClick={() => edit(user)}>Edit</button><button className="danger-button" onClick={() => remove(user)}>Delete</button></div></td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!users.length && <p className="muted">No user accounts found.</p>}
      </section>
    </div>
  );
}
