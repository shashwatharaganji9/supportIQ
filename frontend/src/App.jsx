/**
 * Purpose: Declares URL routes, authentication guards, and the page component shown for each route.
 * Called by: Rendered by main.jsx inside React Router.
 */
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import RolesPage from './pages/RolesPage';
import PermissionsPage from './pages/PermissionsPage';
import UsersPage from './pages/UsersPage';
import RequestsPage from './pages/RequestsPage';
import AdminDirectoryPage from './pages/AdminDirectoryPage';
import TicketCreatePage from './pages/TicketCreatePage';
import MyTicketsPage from './pages/MyTicketsPage';
import TicketDetailPage from './pages/TicketDetailPage';

/** Does: Checks for a signed-in session and required permission. It wraps protected routes so unauthorized users are redirected or shown an access message. Used by: Used by each protected Route declared in App. */
function Protected({ permission, children }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="screen-loader">Loading your workspace…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (permission && !session.permissions.includes(permission)) return <AppLayout><section className="empty-state"><h2>Access unavailable</h2><p>Your account does not have permission to view this page.</p></section></AppLayout>;
  return <AppLayout>{children}</AppLayout>;
}
/** Does: Declares the URL routes and renders the corresponding page component. Used by: Mounted by main.jsx inside the router and authentication provider. */
export default function App() {
  const { session, loading } = useAuth();
  return <Routes>
    <Route path="/login" element={session ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/dashboard" element={<Protected><DashboardPage /></Protected>} />
    <Route path="/roles" element={<Protected permission="roles.read"><RolesPage /></Protected>} />
    <Route path="/permissions" element={<Protected permission="permissions.read"><PermissionsPage /></Protected>} />
    <Route path="/users" element={<Protected permission="users.read"><UsersPage /></Protected>} />
    <Route path="/requests" element={<Protected permission="registration_requests.read"><RequestsPage /></Protected>} />
    <Route path="/clients" element={<Protected permission="clients.read"><AdminDirectoryPage kind="clients" /></Protected>} />
    <Route path="/projects" element={<Protected permission="projects.read"><AdminDirectoryPage kind="projects" /></Protected>} />
    <Route path="/tickets/new" element={<Protected permission="tickets.create"><TicketCreatePage /></Protected>} />
    <Route path="/my-tickets" element={<Protected permission="tickets.read"><MyTicketsPage /></Protected>} />
    <Route path="/my-tickets/:ticketNumber" element={<Protected permission="tickets.read"><TicketDetailPage /></Protected>} />
    <Route path="*" element={<Navigate to={loading ? '/login' : session ? '/dashboard' : '/login'} replace />} />
  </Routes>;
}
