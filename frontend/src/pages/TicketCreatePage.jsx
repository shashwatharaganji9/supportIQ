/**
 * Purpose: Displays the requester ticket form and loads only that requester's active projects.
 * Called by: Rendered at /tickets/new by App.jsx; ticket requests go to the FastAPI ticket router.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketApi } from '../api';
import './TicketsPage.css';

const categories = [
  ['NETWORK_CONNECTIVITY', 'Network Connectivity'], ['HARDWARE_FAILURE', 'Hardware Failure'],
  ['SOFTWARE_APPLICATION', 'Software/Application Issue'], ['DATABASE_ISSUE', 'Database Issue'],
  ['ACCESS_PERMISSIONS', 'Access and Permissions'], ['EMAIL_COLLABORATION', 'Email and Collaboration'],
  ['CLOUD_INFRASTRUCTURE', 'Cloud and Infrastructure'], ['OTHER', 'Other']
];
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

/** Does: Loads Requester projects and departments, then submits a new ticket with its initial values. Used by: Rendered at /tickets/new by App.jsx. */
export default function TicketCreatePage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', description: '', projectId: '', supportDepartmentId: '', category: '', priority: 'MEDIUM' });

  // This effect loads the Requester's allowed project choices and active departments when the form opens.
  useEffect(() => {
    Promise.all([ticketApi('/tickets/projects'), ticketApi('/tickets/departments')])
      .then(([projectRows, departmentRows]) => { setProjects(projectRows); setDepartments(departmentRows); })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  /** Does: Sends the validated ticket fields to FastAPI, shows an error or opens the created ticket. Used by: Called when the ticket form is submitted. */
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const ticket = await ticketApi('/tickets', { method: 'POST', body: form });
      navigate(`/my-tickets/${encodeURIComponent(ticket.ticketNumber)}`);
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  }

  if (loading) return <div className="screen-loader">Loading ticket form…</div>;
  return <div className="tickets-page">
    <div className="page-heading"><div><h1>Raise a ticket</h1><p>Describe the issue so the support team can review it.</p></div></div>
    {error && <div className="flash error" role="alert">{error}</div>}
    {!projects.length ? <section className="panel empty-state"><h2>No project is linked to your account</h2><p>Ask your administrator to add you to an active project before submitting a ticket.</p></section> :
      <section className="panel ticket-form-panel"><form className="ticket-form" onSubmit={submit}>
        <label className="field">Project<select required value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}><option value="">Select your project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.clientName} · {project.name}</option>)}</select></label>
        <label className="field">Support department<select required value={form.supportDepartmentId} onChange={(e) => setForm({ ...form, supportDepartmentId: e.target.value })}><option value="">Select a department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
        <label className="field">Issue category<select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="">Select a category</option>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="field">Priority<select required value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{priorities.map((priority) => <option key={priority} value={priority}>{priority.charAt(0) + priority.slice(1).toLowerCase()}</option>)}</select><small>Priority indicates urgency. A Manager will assess the work complexity.</small></label>
        <label className="field full-width">Ticket title<input required minLength="5" maxLength="180" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Briefly summarize the issue" /></label>
        <label className="field full-width">Detailed description<textarea required minLength="10" maxLength="10000" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Include what happened, when it started, and any steps you have tried." /></label>
        <div className="ticket-form-note full-width">The ticket will be submitted as <b>Not Started</b>. A Manager reviews and classifies it before Engineer assignment.</div>
        <div className="form-actions full-width"><button className="primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit ticket'}</button><button type="button" className="outline" onClick={() => navigate('/my-tickets')}>Cancel</button></div>
      </form></section>}
  </div>;
}
