'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { login } from '@/services/api';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // If already logged in, redirect to dashboard
    if (localStorage.getItem('auth_token')) {
      router.push('/');
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await login({ username: username.trim(), password: password.trim() });
      const { token, user } = res.data;

      localStorage.setItem('auth_token', token);
      localStorage.setItem('auth_user', JSON.stringify(user));

      router.push('/');
      // Trigger a reload or navigation state update
      if (typeof window !== 'undefined') {
        window.location.href = '/';
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.response?.data?.message || 'Invalid username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'radial-gradient(circle at center, #1e1b4b 0%, #0a0e1a 100%)',
      padding: 20
    }}>
      <div style={{
        background: 'rgba(26, 34, 53, 0.65)',
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(168, 85, 247, 0.2)',
        borderRadius: 16,
        padding: 40,
        width: '100%',
        maxWidth: 420,
        boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.5), 0 0 40px rgba(168, 85, 247, 0.1)',
        textAlign: 'center'
      }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>🥦</div>
        <h1 style={{
          fontSize: 28,
          fontWeight: 700,
          marginBottom: 6,
          color: '#ffffff',
          letterSpacing: -0.5
        }}>
          First<span style={{ color: 'var(--accent)' }}>Mart</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 30 }}>
          Admin Dashboard Portal
        </p>

        {error ? (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid var(--danger)',
            color: '#fca5a5',
            padding: '12px 16px',
            borderRadius: 8,
            fontSize: 13,
            marginBottom: 20,
            textAlign: 'left'
          }}>
            ⚠️ {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 20, textAlign: 'left' }}>
            <label style={{
              display: 'block',
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'uppercase',
              color: 'var(--text-secondary)',
              marginBottom: 8,
              letterSpacing: 0.5
            }}>
              Username
            </label>
            <input
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'rgba(10, 14, 26, 0.5)',
                color: '#ffffff',
                fontSize: 14,
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              required
            />
          </div>

          <div style={{ marginBottom: 30, textAlign: 'left' }}>
            <label style={{
              display: 'block',
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'uppercase',
              color: 'var(--text-secondary)',
              marginBottom: 8,
              letterSpacing: 0.5
            }}>
              Password
            </label>
            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'rgba(10, 14, 26, 0.5)',
                color: '#ffffff',
                fontSize: 14,
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px 20px',
              borderRadius: 10,
              border: 'none',
              background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)',
              color: '#ffffff',
              fontSize: 15,
              fontWeight: 600,
              boxShadow: '0 4px 12px rgba(168, 85, 247, 0.3)',
              transition: 'transform 0.1s, opacity 0.2s'
            }}
            onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.98)'}
            onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
            onClick={(e) => {
              if (loading) e.preventDefault();
            }}
          >
            {loading ? 'Logging in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 24, fontSize: 11, color: 'var(--text-muted)' }}>
          Tip: Default Superadmin is admin / admin123
        </div>
      </div>
    </div>
  );
}
