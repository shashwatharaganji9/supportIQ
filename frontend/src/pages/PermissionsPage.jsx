import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import useFlash from '../components/useFlash';
import './PermissionsPage.css';

export default function PermissionsPage() {
  const canWrite = useAuth().session?.permissions.includes('permissions.write'); const [rows, setRows] = useState([]); const [flash, show] = useFlash(); const [editing, setEditing] = useState(null); const [key, setKey] = useState(''); const [description, setDescription] = useState(''); const [busy, setBusy] = useState(false);
  async function load() { setRows(await api('/permissions')); }
  useEffect(() => { load().catch((e) => show(e.message, 'error')); }, []);
  function edit(row) { setEditing(row); setKey(row.key); setDescription(row.description || ''); }
  function reset() { setEditing(null); setKey(''); setDescription(''); }
  async function save(event) { event.preventDefault(); setBusy(true); try { await api(editing ? `/permissions/${editing.id}` : '/permissions', { method: editing ? 'PUT' : 'POST', body: { key, description } }); reset(); await load(); show('Permission saved.'); } catch (e) { show(e.message, 'error'); } finally { setBusy(false); } }
  return <div className="permissions-page"><div className="page-heading"><div><h1>Permissions</h1><p>Capabilities that can be assigned to roles.</p></div></div>{flash && <div className={`flash ${flash.type}`}>{flash.message}</div>}<div className="permissions-layout">{canWrite && <section className="panel"><h2>{editing ? 'Edit description' : 'Add permission'}</h2><form className="form-grid" onSubmit={save}><label className="field">Permission key<input required maxLength="120" pattern="[a-z][a-z0-9_.:-]{1,119}" title="Use a key such as tickets.read" value={key} readOnly={Boolean(editing)} onChange={(e) => setKey(e.target.value)} placeholder="tickets.read" /></label><label className="field">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label><div className="form-actions"><button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add permission'}</button>{editing && <button className="outline" type="button" onClick={reset}>Cancel</button>}</div></form></section>}<section className="panel"><div className="panel-heading"><h2>Available permissions</h2><span className="muted">{rows.length} capabilities</span></div><div className="table-wrap"><table><thead><tr><th>Key</th><th>Description</th>{canWrite && <th>Action</th>}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><code>{row.key}</code></td><td>{row.description}</td>{canWrite && <td><button className="outline" onClick={() => edit(row)}>Edit</button></td>}</tr>)}</tbody></table></div>{!rows.length && <p className="muted">No permissions configured.</p>}</section></div></div>;
}
