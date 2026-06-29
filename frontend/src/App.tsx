import { useState, useEffect } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navigation from './components/Navigation';
import CitizenPortal from './pages/CitizenPortal';
import PublicPortal from './pages/PublicPortal';
import Login from './pages/Login';

// Configure Backend API Endpoint
const BACKEND_URL = "";

function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('citizenToken'));
  const [user, setUser] = useState<any | null>(null);

  // Restore cached user on mount
  useEffect(() => {
    const cached = localStorage.getItem('citizenUser');
    if (cached) {
      try {
        setUser(JSON.parse(cached));
      } catch { /* ignore */ }
    }
  }, []);

  // Set Axios default auth header whenever token changes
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
    localStorage.removeItem('citizenToken');
    localStorage.removeItem('citizenUser');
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
              <Navigate to="/citizen" replace />
            )
          } 
        />
        
        {/* Protected Routes Wrapper */}
        <Route 
          path="/" 
          element={
            (!token || !user) ? <Navigate to="/login" replace /> : (
              <div className="app-container">
                <Navigation user={user} onLogout={handleLogout} />
                <main className="main-content">
                  <Routes>
                    <Route path="/citizen" element={<CitizenPortal backendUrl={BACKEND_URL} />} />
                    <Route path="/public" element={<PublicPortal backendUrl={BACKEND_URL} />} />
                    <Route path="*" element={<Navigate to="/citizen" replace />} />
                  </Routes>
                </main>
              </div>
            )
          } 
        >
          {/* Nested routes logic manually handled in element above for layout simplicity */}
          <Route path="/citizen" element={<></>} />
          <Route path="/public" element={<></>} />
        </Route>
        
        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
