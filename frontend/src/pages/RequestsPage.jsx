/**
 * Purpose: Lists registration requests and lets authorized Admins approve or reject them.
 * Called by: Rendered for /requests by App.jsx; review buttons call the registration request API.
 */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import useFlash from '../components/useFlash';
import './RequestsPage.css';

/** Does: Loads and displays registration requests with review controls for authorized Admins. Used by: Rendered at /requests by App.jsx. */
export default function RequestsPage() {
  const canReview = useAuth().session?.permissions.includes('registration_requests.review'); const [requests, setRequests] = useState([]); const [flash, show] = useFlash(); const [busyId, setBusyId] = useState(null);
  /** Does: Fetches the registration request list from the backend. Used by: Called when the page opens and after an approval or rejection. */
  async function load() { setRequests(await api('/registration-requests')); }
  useEffect(() => { load().catch((e) => show(e.message, 'error')); }, []);
  /** Does: Posts the selected approve/reject action for a pending request and refreshes the list. Used by: Called by the Approve and Reject buttons. */
  async function decide(request, action) { if (action === 'reject' && !window.confirm(`Reject ${request.username}'s access request?`)) return; setBusyId(request.id); try { await api(`/registration-requests/${request.id}/${action}`, { method: 'POST', body: {} }); await load(); show(`Request ${action === 'approve' ? 'approved' : 'rejected'}.`); } catch (e) { show(e.message, 'error'); } finally { setBusyId(null); } }
  const pending = requests.filter((r) => r.status === 'pending').length;
  return <div className="requests-page"><div className="page-heading"><div><h1>Registration requests</h1><p>Review requester account applications submitted by users.</p></div><span className="badge">{pending} pending</span></div>{flash && <div className={`flash ${flash.type}`}>{flash.message}</div>}{!requests.length ? <section className="panel empty-state"><h2>No requests yet</h2><p>New access applications will appear here.</p></section> : <div className="request-list">{requests.map((request) => <article className="panel request-card" key={request.id}><div className="request-top"><div><b>{[request.firstName, request.lastName].filter(Boolean).join(' ') || request.username}</b><small>{request.username} · {request.email}</small></div><span className={`status ${request.status}`}>{request.status}</span></div><div className="request-meta"><span>Role: <b>{request.requestedRoleName}</b></span><span>Client: <b>{request.clientName || '—'}</b> · Project: <b>{request.projectName || '—'}</b></span><span>Submitted {new Date(request.createdAt).toLocaleDateString()}</span></div><p className="request-reason">{request.reason}</p>{request.status === 'pending' && canReview && <div className="request-actions"><button className="primary" disabled={busyId === request.id} onClick={() => decide(request, 'approve')}>{busyId === request.id ? 'Processing…' : 'Approve'}</button><button className="danger-button" disabled={busyId === request.id} onClick={() => decide(request, 'reject')}>Reject</button></div>}</article>)}</div>}</div>;
}
