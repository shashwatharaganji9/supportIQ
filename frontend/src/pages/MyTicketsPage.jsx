/**
 * Purpose: Lists tickets belonging to the signed-in Requester.
 * Called by: Rendered at /my-tickets by App.jsx and calls the FastAPI ticket endpoints.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ticketApi } from '../api';
import './TicketsPage.css';

/** Does: Loads and displays the signed-in Requester's ticket list. Used by: Rendered at /my-tickets by App.jsx. */
export default function MyTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // This effect retrieves only the current Requester's tickets when the page opens.
  useEffect(() => {
    ticketApi('/tickets').then(setTickets).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="screen-loader">Loading your tickets…</div>;
  return <div className="tickets-page">
    <div className="page-heading"><div><h1>My Tickets</h1><p>Track support requests submitted from your account.</p></div><Link className="primary ticket-link-button" to="/tickets/new">+ Raise a ticket</Link></div>
    {error && <div className="flash error" role="alert">{error}</div>}
    {!tickets.length ? <section className="panel empty-state"><h2>No tickets yet</h2><p>Your submitted requests will appear here.</p><Link to="/tickets/new">Raise your first ticket</Link></section> :
      <section className="panel"><div className="panel-heading"><h2>Submitted tickets</h2><span className="muted">{tickets.length} total</span></div><div className="table-wrap"><table><thead><tr><th>Ticket</th><th>Title</th><th>Project</th><th>Department</th><th>Priority</th><th>Status</th><th>Created</th><th>Engineer</th></tr></thead><tbody>
        {tickets.map((ticket) => <tr key={ticket.id}><td><Link to={`/my-tickets/${encodeURIComponent(ticket.ticketNumber)}`}><b>{ticket.ticketNumber}</b></Link></td><td>{ticket.title}</td><td>{ticket.projectName}</td><td>{ticket.supportDepartmentName}</td><td><span className={`ticket-priority ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span></td><td><span className={`ticket-status ${ticket.status.toLowerCase()}`}>{ticket.status.replace('_', ' ')}</span></td><td>{new Date(ticket.createdAt).toLocaleDateString()}</td><td>{ticket.assignedEngineerName || 'Not assigned'}</td></tr>)}
      </tbody></table></div></section>}
  </div>;
}
