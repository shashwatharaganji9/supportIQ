/**
 * Purpose: Lists roles and lets authorized Admins edit role details and permission mappings.
 * Called by: Rendered for /roles by App.jsx; changes use the roles and permissions APIs.
 */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import useFlash from '../components/useFlash';
import './RolesPage.css';

/** Does: Loads roles and permission choices and renders the role editor and permission mapping UI. Used by: Rendered at /roles by App.jsx. */
export default function RolesPage() {
  const { session } = useAuth(); const canWrite = session?.permissions.includes('roles.write'); const canAssign = session?.permissions.includes('role_permissions.write');
  const [roles, setRoles] = useState([]); const [permissions, setPermissions] = useState([]); const [selected, setSelected] = useState(null); const [assigned, setAssigned] = useState([]); const [flash, show] = useFlash(); const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', selfServiceSelectable: false });
  /** Does: Reloads roles and keeps the current selection valid. Used by: Called after role create, update, or delete. */
  async function loadRoles() { const data = await api('/roles'); setRoles(data); if (selected) { const active = data.find((r) => r.id === selected.id); if (active) choose(active); else reset(); } }
  /** Does: Selects a role and requests its currently assigned permissions. Used by: Called when a role is clicked and after a role save. */
  async function choose(role) { setSelected(role); setForm({ name: role.name, description: role.description || '', selfServiceSelectable: role.selfServiceSelectable }); try { setAssigned((await api(`/roles/${role.id}/permissions`)).map((p) => String(p.id))); } catch (e) { show(e.message, 'error'); } }
  /** Does: Clears the role editor and selection. Used by: Called by New role and after deletion. */
  function reset() { setSelected(null); setForm({ name: '', description: '', selfServiceSelectable: false }); setAssigned([]); }
  useEffect(() => { Promise.all([api('/roles'), api('/permissions')]).then(([r,p]) => { setRoles(r); setPermissions(p); if (r[0]) choose(r[0]); }).catch((e) => show(e.message, 'error')); }, []);
  /** Does: Creates a new role or updates the selected role. Used by: Called when the role form is submitted. */
  async function saveRole(event) { event.preventDefault(); setBusy(true); try { const role = selected ? await api(`/roles/${selected.id}`, { method: 'PUT', body: form }) : await api('/roles', { method: 'POST', body: form }); await loadRoles(); await choose(role); show('Role saved.'); } catch (e) { show(e.message, 'error'); } finally { setBusy(false); } }
  /** Does: Sends the selected permission IDs for the current role. Used by: Called by Save permissions. */
  async function savePermissions() { if (!selected) return; try { await api(`/roles/${selected.id}/permissions`, { method: 'PUT', body: { permissionIds: assigned } }); show('Role permissions saved.'); } catch (e) { show(e.message, 'error'); } }
  /** Does: Confirms and deletes the selected role, then reloads the list. Used by: Called by the Delete button. */
  async function deleteRole() { if (!selected || !window.confirm(`Delete ${selected.name}?`)) return; try { await api(`/roles/${selected.id}`, { method: 'DELETE' }); reset(); await loadRoles(); show('Role deleted.'); } catch (e) { show(e.message, 'error'); } }
  return <div className="roles-page"><div className="page-heading"><div><h1>Roles</h1><p>Define access groups and the permissions assigned to each.</p></div>{canWrite && <button className="primary" onClick={reset}>+ New role</button>}</div>{flash && <div className={`flash ${flash.type}`}>{flash.message}</div>}<div className="split-layout"><section className="panel role-list-panel"><div className="panel-heading"><h2>Configured roles</h2><span className="muted">{roles.length}</span></div>{roles.map((role) => <button key={role.id} className={`list-item${selected?.id === role.id ? ' selected' : ''}`} onClick={() => choose(role)}><span><b>{role.name}</b><small>{role.description || 'No description'}</small></span><span>›</span></button>)}</section><section className="panel role-editor"><div className="panel-heading"><h2>{selected ? 'Edit role' : 'Create role'}</h2>{selected && canWrite && <button className="danger-button" onClick={deleteRole}>Delete</button>}</div><form className="form-grid" onSubmit={saveRole}><label className="field">Role name<input required maxLength="80" value={form.name} disabled={!canWrite} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="field">Description<textarea value={form.description} disabled={!canWrite} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label className="checkbox-line"><input type="checkbox" checked={form.selfServiceSelectable} disabled={!canWrite} onChange={(e) => setForm({ ...form, selfServiceSelectable: e.target.checked })} /> Available in self-service registration</label>{canWrite && <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save role'}</button>}</form><hr /><div className="panel-heading"><div><h2>Role permissions</h2><p className="muted">Select the capabilities granted to this role.</p></div></div><div className="permission-grid">{permissions.map((p) => <label key={p.id} className="permission-option"><input type="checkbox" checked={assigned.includes(String(p.id))} disabled={!selected || !canAssign} onChange={(e) => setAssigned(e.target.checked ? [...assigned, String(p.id)] : assigned.filter((id) => id !== String(p.id)))} /><span><b>{p.key}</b><small>{p.description}</small></span></label>)}</div>{canAssign && <button className="outline" disabled={!selected} onClick={savePermissions}>Save permissions</button>}</section></div></div>;
}
