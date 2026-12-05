import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { login } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await login(username.trim(), password);
      signIn(data.user);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-card__brand">
          <div className="login-card__mark">INV</div>
          <h1 style={{ fontSize: 18 }}>Investigativa</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '4px 0 0' }}>
            Banco de dados investigativo — acesso restrito
          </p>
          <span className="login-card__classification">Confidencial</span>
        </div>

        {error && <div className="notification notification--error">{error}</div>}

        <div className="form-field" style={{ marginBottom: 12 }}>
          <label htmlFor="username">Usuário</label>
          <input
            id="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoFocus
            required
          />
        </div>

        <div className="form-field" style={{ marginBottom: 18 }}>
          <label htmlFor="password">Senha</label>
          <div className="password-input">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="password-input__toggle"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              aria-pressed={showPassword}
              title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {showPassword ? (
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M12 5c5.05 0 9.27 3.11 11 7.5-1.73 4.39-5.95 7.5-11 7.5S2.73 16.89 1 12.5C2.73 8.11 6.95 5 12 5Zm0 2C8.02 7 4.56 9.36 3.17 12.5 4.56 15.64 8.02 18 12 18s7.44-2.36 8.83-5.5C19.44 9.36 15.98 7 12 7Zm0 2.25A3.25 3.25 0 1 1 12 15.75 3.25 3.25 0 0 1 12 9.25Zm0 1.75a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M2.1 3.51 3.5 2.1 21.9 20.5l-1.41 1.41-3.2-3.2c-1.55.86-3.35 1.29-5.29 1.29-5.05 0-9.27-3.11-11-7.5a12.77 12.77 0 0 1 4.13-5.36L2.1 3.51Zm6.86 6.86 1.14 1.14a2 2 0 0 0 2.39 2.39l1.14 1.14A3.5 3.5 0 0 1 8.96 10.37Zm2.8-2.8 4.47 4.47.02-.54A4.25 4.25 0 0 0 12 7.25c-.42 0-.83.06-1.24.18ZM12 5c5.05 0 9.27 3.11 11 7.5a12.73 12.73 0 0 1-3.61 4.96l-1.43-1.43A10.7 10.7 0 0 0 20.83 12.5 9.82 9.82 0 0 0 12 7c-.99 0-1.95.14-2.86.41L7.47 5.74A12.9 12.9 0 0 1 12 5Z"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="button button--primary"
          style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
          disabled={loading}
        >
          {loading ? 'Entrando...' : 'Acessar sistema'}
        </button>
      </form>
    </div>
  );
}
