import { useState, useEffect } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import { ShieldAlert, LogOut, User } from 'lucide-react';

const BACKEND_URL = "";

function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('adminToken'));
  const [user, setUser] = useState<any | null>(null);

  useEffect(() => {
    const cachedUser = localStorage.getItem('adminUser');
    if (cachedUser) {
      try {
        setUser(JSON.parse(cachedUser));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Configure Axios default headers whenever token changes
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  const handleLogin = (newToken: string, newUser: any) => {
    setToken(newToken);
    setUser(newUser);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    setToken(null);
    setUser(null);
  };

  return (
    <Router>
      <Routes>
        <Route 
          path="/login" 
          element={
            !token || !user ? (
              <Login backendUrl={BACKEND_URL} onLogin={handleLogin} />
            ) : (
              <Navigate to="/dashboard" replace />
            )
          } 
        />

        {/* Protected Dashboard Route */}
        <Route 
          path="/dashboard" 
          element={
            (!token || !user) ? <Navigate to="/login" replace /> : (
              <div className="app-container">
                {/* Admin Nav Header */}
                <header className="nav-header">
                  <div className="nav-logo">
                    <ShieldAlert size={28} style={{ color: 'var(--color-primary)' }} />
                    <span className="gradient-text">CivicShield Admin Control</span>
                  </div>
                  <div className="user-actions">
                    <div className="user-info">
                      <User size={16} />
                      <span>{user.username}</span>
                      <span className="user-role-badge">{user.role}</span>
                    </div>
                    <button onClick={handleLogout} className="nav-link logout-btn">
                      <LogOut size={16} />
                      Logout
                    </button>
                  </div>
                </header>

                {/* Main Admin Dashboard */}
                <main className="main-content">
                  <AdminDashboard backendUrl={BACKEND_URL} token={token} />
                </main>
              </div>
            )
          } 
        />

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
