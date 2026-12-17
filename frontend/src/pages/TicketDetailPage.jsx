/**
 * Purpose: Shows the details and audit history of one ticket owned by the signed-in Requester.
 * Called by: Rendered at /my-tickets/:ticketNumber by App.jsx.
 */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ticketApi } from '../api';
import './TicketsPage.css';

/** Does: Fetches and displays one ticket and its creation history. Used by: Rendered when a Requester opens a ticket number. */
export default function TicketDetailPage() {
  const { ticketNumber } = useParams();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // This effect loads the ticket detail; the FastAPI service checks ownership against the JWT user.
  useEffect(() => {
    ticketApi(`/tickets/${encodeURIComponent(ticketNumber)}`).then(setTicket).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, [ticketNumber]);

  if (loading) return <div className="screen-loader">Loading ticket…</div>;
  if (error) return <div className="tickets-page"><div className="flash error" role="alert">{error}</div><Link to="/my-tickets">Back to My Tickets</Link></div>;
  if (!ticket) return null;
  return <div className="tickets-page">
    <div className="page-heading"><div><Link to="/my-tickets">← My Tickets</Link><h1>{ticket.ticketNumber}</h1><p>{ticket.title}</p></div><span className={`ticket-status ${ticket.status.toLowerCase()}`}>{ticket.status.replace('_', ' ')}</span></div>
    <div className="ticket-detail-grid">
      <section className="panel ticket-description"><div className="panel-heading"><h2>Issue description</h2></div><p className="ticket-description-text">{ticket.description}</p></section>
      <section className="panel"><div className="panel-heading"><h2>Ticket details</h2></div><dl className="ticket-detail-list"><dt>Project</dt><dd>{ticket.clientName} · {ticket.projectName}</dd><dt>Department</dt><dd>{ticket.supportDepartmentName}</dd><dt>Category</dt><dd>{ticket.category.replaceAll('_', ' ')}</dd><dt>Priority</dt><dd><span className={`ticket-priority ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span></dd><dt>Complexity</dt><dd>{ticket.complexity || 'Pending Manager review'}</dd><dt>Assigned Engineer</dt><dd>{ticket.assignedEngineerName || 'Not assigned'}</dd><dt>Created</dt><dd>{new Date(ticket.createdAt).toLocaleString()}</dd></dl></section>
      <section className="panel ticket-history"><div className="panel-heading"><h2>Ticket history</h2></div>{ticket.history.length ? <ol>{ticket.history.map((event) => <li key={event.id}><b>{event.changeType.replaceAll('_', ' ')}</b><span>{event.changedByName || 'SupportIQ'} · {new Date(event.changedAt).toLocaleString()}</span></li>)}</ol> : <p className="muted">No history is available.</p>}</section>
    </div>
  </div>;
}
