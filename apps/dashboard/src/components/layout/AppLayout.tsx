import {
  Activity,
  AlertTriangle,
  Bell,
  FolderKanban,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../stores/auth-store';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: Activity },
  { to: '/crashes', label: 'Crash Reports', icon: AlertTriangle },
  { to: '/logs', label: 'Application Logs', icon: ScrollText },
  { to: '/login-activity', label: 'Login Activity', icon: ShieldCheck },
  { to: '/projects', label: 'Projects & Keys', icon: FolderKanban },
  { to: '/users', label: 'Users & Access', icon: Users },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, projects, activeProject, setActiveProjectId, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Activity size={20} color="#60a5fa" />
          <span>BarberGo</span>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div style={{ borderTop: '1px solid #1e293b', paddingTop: 12 }}>
          <div style={{ fontSize: 12, color: '#94a3b8', padding: '0 8px 8px' }}>
            {user?.email}
          </div>
          <button
            type="button"
            className="nav-link"
            style={{ width: '100%', background: 'transparent', border: 0, cursor: 'pointer' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="row">
            <button
              type="button"
              className="btn btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation"
            >
              <Menu size={16} />
            </button>

            <label htmlFor="project-switcher" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Project:
            </label>
            <select
              id="project-switcher"
              className="select"
              value={activeProject?.id ?? ''}
              onChange={(e) => setActiveProjectId(e.target.value)}
              disabled={projects.length === 0}
            >
              {projects.length === 0 ? (
                <option value="">No projects</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.environment})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="row" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            <span>{user?.accountName}</span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
