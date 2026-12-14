/**
 * Purpose: Implements Admin client and project lists, forms, activation controls, and API calls.
 * Called by: Rendered for /clients and /projects routes by App.jsx.
 */
import { useEffect, useState } from 'react';
import { api } from '../api';
import useFlash from '../components/useFlash';
import { useAuth } from '../AuthContext';
import './AdminDirectoryPage.css';

const empty = { name: '', code: '', clientId: '', active: true };
/** Does: Renders either client management or project management based on the kind prop. Used by: Mounted at /clients and /projects by App.jsx. */
export default function AdminDirectoryPage({ kind }) {
  const isProjects = kind === 'projects';
  const endpoint = isProjects ? '/projects' : '/clients';
  const [items, setItems] = useState([]); const [clients, setClients] = useState([]);
  const [form, setForm] = useState(empty); const [editing, setEditing] = useState(null); const [busy, setBusy] = useState(false);
  const [flash, show] = useFlash();
  const canWrite = useAuth().session?.permissions.includes(isProjects ? 'projects.write' : 'clients.write');
  /** Does: Fetches the current client or project rows from the matching endpoint. Used by: Called when this page opens and after a successful save. */
  async function load() { setItems(await api(endpoint)); }
  useEffect(() => { load().catch((e) => show(e.message, 'error')); if (isProjects) api('/clients').then(setClients).catch((e) => show(e.message, 'error')); }, [kind]);
  /** Does: Clears the selected record and restores an empty form. Used by: Called after a save and by the Cancel button. */
  function reset() { setEditing(null); setForm(empty); }
  /** Does: Copies the clicked client or project values into the form. Used by: Called by each row Edit button. */
  function edit(item) { setEditing(item.id); setForm({ name: item.name, code: isProjects ? item.projectCode : item.clientCode, clientId: String(item.clientId || ''), active: item.active }); }
  /** Does: Sends form values to create or update a client or project, then refreshes the list. Used by: Called by the form submit event. */
  async function save(event) {
    event.preventDefault(); setBusy(true);
    const body = isProjects ? { name: form.name, projectCode: form.code, clientId: form.clientId, active: form.active } : { name: form.name, clientCode: form.code, active: form.active };
    try { await api(editing ? `${endpoint}/${editing}` : endpoint, { method: editing ? 'PUT' : 'POST', body }); reset(); await load(); show(`${isProjects ? 'Project' : 'Client'} saved.`); }
    catch (e) { show(e.message, 'error'); } finally { setBusy(false); }
  }
  const title = isProjects ? 'Project Management' : 'Client Management';
  return <div className="directory-page"><div className="page-heading"><div><h1>{title}</h1><p>{isProjects ? 'Manage client projects and their availability.' : 'Manage client organizations and their availability.'}</p></div></div>
    {flash && <div className={`flash ${flash.type}`}>{flash.message}</div>}
    {canWrite && <section className="panel directory-form"><div className="panel-heading"><h2>{editing ? `Edit ${isProjects ? 'project' : 'client'}` : `Add a ${isProjects ? 'project' : 'client'}`}</h2></div><form className="directory-form-grid" onSubmit={save}>
      <label className="field">{isProjects ? 'Project name' : 'Client name'}<input required maxLength="180" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label className="field">{isProjects ? 'Project code' : 'Client code'}<input required maxLength={isProjects ? 50 : 40} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>
      {isProjects && <label className="field">Client<select required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}><option value="">Choose a client</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {editing && <label className="checkbox-line"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>}
      <div className="form-actions"><button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : `Create ${isProjects ? 'project' : 'client'}`}</button>{editing && <button type="button" className="outline" onClick={reset}>Cancel</button>}</div>
    </form></section>}
    <section className="panel"><div className="panel-heading"><h2>{isProjects ? 'Projects' : 'Clients'}</h2><span className="muted">{items.length} records</span></div><div className="table-wrap"><table><thead><tr>{isProjects ? <><th>Project</th><th>Code</th><th>Client</th><th>Requesters</th></> : <><th>Client</th><th>Code</th><th>Projects</th></>}<th>Status</th><th>Actions</th></tr></thead><tbody>
      {items.map((item) => <tr key={item.id}>{isProjects ? <><td><b>{item.name}</b></td><td>{item.projectCode}</td><td>{item.clientName}</td><td>{item.requesterCount ?? 0}</td></> : <><td><b>{item.name}</b></td><td>{item.clientCode}</td><td>{item.projectCount ?? 0}</td></>}<td>{item.active ? 'Active' : 'Inactive'}</td><td>{canWrite && <button className="outline" onClick={() => edit(item)}>Edit</button>}</td></tr>)}
    </tbody></table></div>{!items.length && <p className="muted">No {isProjects ? 'projects' : 'clients'} have been added.</p>}</section>
  </div>;
}
