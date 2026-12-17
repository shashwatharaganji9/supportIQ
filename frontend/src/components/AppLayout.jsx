/**
 * Purpose: Renders the shared sidebar, permission-filtered navigation, top bar, and signed-in identity.
 * Called by: Wrapped around protected pages by the route guard in App.jsx.
 */
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import './AppLayout.css';

const links = [
  ['/my-tickets', 'My Tickets', '▤', 'tickets.read'], ['/tickets/new', 'New Ticket', '+', 'tickets.create'],
  ['/clients', 'Clients', '◉', 'clients.read'], ['/projects', 'Projects', '▣', 'projects.read'],
  ['/dashboard', 'Overview', '◫', null], ['/roles', 'Roles', '♙', 'roles.read'],
  ['/permissions', 'Permissions', '⌑', 'permissions.read'], ['/users', 'Users', '♧', 'users.read'],
  ['/requests', 'Requests', '◇', 'registration_requests.read']
];
const names = Object.fromEntries(links.map(([path, title]) => [path, title]));
/** Does: Renders the shared sidebar, top bar, current user identity, and only navigation links the user may access. Used by: Wrapped around protected pages by Protected in App.jsx. */
export default function AppLayout({ children }) {
  const { session, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const user = session?.user || {};
  return <div className="app-shell">
    <aside className="sidebar">
      <NavLink className="brand" to="/dashboard"><span className="brand-mark">S</span><span><b>Support IQ</b><small>IT SERVICE DESK</small></span></NavLink>
      <p className="nav-label">WORKSPACE</p>
      <nav>{links.filter(([, , , permission]) => !permission || session?.permissions.includes(permission)).map(([path, label, icon]) => <NavLink key={path} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} to={path}><span>{icon}</span>{label}</NavLink>)}</nav>
      <div className="sidebar-bottom"><span className="avatar">{String(user.name || '?').slice(0, 1).toUpperCase()}</span><span className="identity"><b>{user.name}</b><small>{user.roleName}</small></span><button className="icon-button" title="Sign out" onClick={() => { signOut(); navigate('/login'); }}>↗</button></div>
    </aside>
    <section className="main-area"><header className="topbar"><span>Workspace <b>/</b> <strong>{names[location.pathname] || 'Overview'}</strong></span><span className="top-user">{user.name}</span></header><main className="content">{children}</main></section>
  </div>;
}
