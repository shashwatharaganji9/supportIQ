import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import useFlash from '../components/useFlash';
import './UsersPage.css';

const blank = { username: '', email: '', password: '', roleId: '', active: true };
const legacyRoleAliases = { ADMINISTRATOR: 'ADMIN' };
const builtInRoleOrder = ['ADMIN', 'MANAGER', 'ENGINEER', 'REQUESTER'];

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

export default function UsersPage() {
  const canWrite = useAuth().session?.permissions.includes('users.write');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [flash, show] = useFlash();
  const [busy, setBusy] = useState(false);

  async function loadUsers() {
    setUsers(await api('/users'));
  }

  useEffect(() => {
    Promise.all([api('/users'), api('/roles')])
      .then(([userRows, roleRows]) => {
        setUsers(userRows);
        setRoles(uniqueRoles(roleRows));
      })
      .catch((error) => show(error.message, 'error'));
  }, []);

  function edit(user) {
    setEditing(user.id);
    setForm({ username: user.name, email: user.email, password: '', roleId: String(user.roleId), active: user.active });
  }

  function reset() {
    setEditing(null);
    setForm(blank);
  }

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
        <div className="table-wrap">
          <table>
            <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th>{canWrite && <th>Actions</th>}</tr></thead>
            <tbody>{users.map((user) => (
              <tr key={user.id}>
                <td><b>{user.name}</b></td><td>{user.email}</td><td><span className="badge">{user.roleName}</span></td><td>{user.active ? 'Active' : 'Inactive'}</td>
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
