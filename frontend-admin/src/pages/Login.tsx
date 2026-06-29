import React, { useState } from 'react';
import { ShieldAlert, Sparkles, Loader2, Lock, User, Key } from 'lucide-react';
import axios from 'axios';

interface LoginProps {
  backendUrl: string;
  onLogin: (token: string, user: any) => void;
}

export default function Login({ backendUrl, onLogin }: LoginProps) {
  const [isRegister, setIsRegister] = useState(false);
  
  // Fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [secretCode, setSecretCode] = useState('');
  
  // UI States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }

    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (isRegister) {
        if (!secretCode.trim()) {
          setError('Please provide the Admin Registration Secret Code.');
          setLoading(false);
          return;
        }
        
        await axios.post(`${backendUrl}/api/auth/register`, {
          username,
          password,
          secretCode
        });

        setMessage('Registration successful! You can now log in.');
        setIsRegister(false);
        setSecretCode('');
      } else {
        const res = await axios.post(`${backendUrl}/api/auth/login`, {
          username,
          password
        });

        const { token, user } = res.data;
        localStorage.setItem('adminToken', token);
        localStorage.setItem('adminUser', JSON.stringify(user));
        
        onLogin(token, user);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      minHeight: '100vh', padding: '1rem', background: 'var(--bg-primary)'
    }}>
      <div className="glass-panel" style={{ width: '420px', padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.25rem' }}>
            <ShieldAlert size={32} style={{ color: 'var(--color-primary)', filter: 'drop-shadow(0 0 8px var(--color-primary))' }} />
            <span className="gradient-text">CivicShield Admin</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            {isRegister ? 'Register administrative credentials' : 'Sign in to access management control'}
          </p>
        </div>

        {error && (
          <div style={{ color: 'var(--color-escalated)', fontSize: '0.85rem', padding: '0.75rem', background: 'rgba(239, 68, 68, 0.08)', borderRadius: 'var(--border-radius-sm)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            {error}
          </div>
        )}

        {message && (
          <div style={{ color: 'var(--color-resolved)', fontSize: '0.85rem', padding: '0.75rem', background: 'rgba(16, 185, 129, 0.08)', borderRadius: 'var(--border-radius-sm)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <User size={14} /> Username
            </label>
            <input
              type="text"
              placeholder="Enter username"
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Lock size={14} /> Password
            </label>
            <input
              type="password"
              placeholder="Enter password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Key size={14} /> Admin Secret Code
              </label>
              <input
                type="password"
                placeholder="Enter registration authorization code"
                className="form-input"
                value={secretCode}
                onChange={(e) => setSecretCode(e.target.value)}
                required={isRegister}
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="loader" style={{ width: '16px', height: '16px' }} />
                <span style={{ marginLeft: '8px' }}>Authenticating...</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                {isRegister ? 'Create Account' : 'Sign In'}
              </>
            )}
          </button>
        </form>

        <div style={{ textAlign: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem', fontSize: '0.85rem' }}>
          <button 
            type="button" 
            style={{ background: 'none', border: 'none', color: 'var(--color-secondary)', cursor: 'pointer', fontWeight: 600 }}
            onClick={() => {
              setIsRegister(!isRegister);
              setError(null);
              setMessage(null);
            }}
          >
            {isRegister ? 'Already have an account? Log In' : 'Need to register? Create Admin Account'}
          </button>
        </div>
      </div>
    </div>
  );
}
