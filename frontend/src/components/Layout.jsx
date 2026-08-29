import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

function navClass({ isActive }) {
  return isActive ? 'nav-link active' : 'nav-link';
}

export default function Layout() {
  const { username, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">SPF</span>
          <div className="brand-text">
            <span className="brand-title">Sapthagiri Poultry</span>
            <span className="brand-sub">Daily supply &amp; balance register</span>
          </div>
        </div>
        <nav className="nav">
          <div className="nav-group">
            <span className="nav-group-label">Wholesale</span>
            <div className="nav-group-buttons">
              <NavLink to="/" end className={navClass}>Reports</NavLink>
              <NavLink to="/purchases" className={navClass}>Purchases</NavLink>
              <NavLink to="/customers" className={navClass}>Sales</NavLink>
              <NavLink to="/closing" className={navClass}>Closing</NavLink>
            </div>
          </div>
          <div className="nav-divider" />
          <div className="nav-group">
            <span className="nav-group-label">Retail</span>
            <div className="nav-group-buttons">
              <NavLink to="/retail" end className={navClass}>Overview</NavLink>
              <NavLink to="/retail/new" className={navClass}>New bill</NavLink>
            </div>
          </div>
          <div className="nav-divider" />
          <div className="nav-group">
            <span className="nav-group-label">Expenditure</span>
            <div className="nav-group-buttons">
              <NavLink to="/expenditure" className={navClass}>Expenses</NavLink>
            </div>
          </div>
        </nav>
        <div className="who">
          <span>{username}</span>
          {isAdmin && (
            <NavLink to="/users" className="btn-ghost" style={{ textDecoration: 'none', display: 'inline-block' }}>Users</NavLink>
          )}
          <button className="btn-ghost" onClick={handleLogout}>Log out</button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
