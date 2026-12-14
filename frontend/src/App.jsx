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

function Protected({ permission, children }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="screen-loader">Loading your workspace…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (permission && !session.permissions.includes(permission)) return <AppLayout><section className="empty-state"><h2>Access unavailable</h2><p>Your account does not have permission to view this page.</p></section></AppLayout>;
  return <AppLayout>{children}</AppLayout>;
}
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
    <Route path="*" element={<Navigate to={loading ? '/login' : session ? '/dashboard' : '/login'} replace />} />
  </Routes>;
}
