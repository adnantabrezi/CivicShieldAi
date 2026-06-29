import { ShieldAlert, Users, Eye, LogOut, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

interface NavigationProps {
  user: { username: string; role: string } | null;
  onLogout: () => void;
}

export default function Navigation({ user, onLogout }: NavigationProps) {
  const location = useLocation();
  const currentTab = location.pathname.includes('public') ? 'public' : 'citizen';

  return (
    <header className="nav-header">
      <div className="nav-logo">
        <ShieldAlert size={28} />
        <span className="gradient-text">CivicShield AI</span>
      </div>
      <nav className="nav-links">
        <Link 
          to="/citizen"
          className={`nav-link ${currentTab === 'citizen' ? 'active' : ''}`}
          style={{ textDecoration: 'none' }}
        >
          <Users size={18} />
          Citizen Portal
        </Link>
        <Link 
          to="/public"
          className={`nav-link ${currentTab === 'public' ? 'active' : ''}`}
          style={{ textDecoration: 'none' }}
        >
          <Eye size={18} />
          Public Portal
        </Link>
      </nav>
      {user && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            <User size={15} />
            <span style={{ fontWeight: 600 }}>{user.username}</span>
          </div>
          <button
            onClick={onLogout}
            className="nav-link"
            style={{ gap: '0.3rem', color: 'var(--color-escalated)', fontSize: '0.85rem', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <LogOut size={15} />
            Logout
          </button>
        </div>
      )}
    </header>
  );
}
