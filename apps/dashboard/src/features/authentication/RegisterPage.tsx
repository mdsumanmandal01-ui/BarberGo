import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../../components/common/States';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';

export function RegisterPage() {
  const { refreshSession } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post('/auth/register', {
        name,
        accountName: accountName.trim() || undefined,
        email,
        password,
      });
      await refreshSession();
      navigate('/projects');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="page-title">Create BarberGo Account</h1>
        <p className="page-subtitle">Set up your diagnostics workspace</p>

        <form className="stack" onSubmit={handleSubmit}>
          {error && <ErrorBanner message={error} />}

          <div className="field">
            <label htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              type="text"
              className="input"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="reg-account">Organization / Workspace Name</label>
            <input
              id="reg-account"
              type="text"
              className="input"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="field">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="reg-password">Password (min 10 chars)</label>
            <input
              id="reg-password"
              type="password"
              className="input"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ marginTop: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
