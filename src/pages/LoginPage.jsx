import { Navigate } from 'react-router-dom';
import { useLogin } from '../hooks/useLogin';
import ThemeToggle from '../components/ThemeToggle';
import { Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const {
    user, username, setUsername, password, setPassword, showPassword, setShowPassword,
    error, loading, destination, handleSubmit,
  } = useLogin();

  if (user) {
    return <Navigate to={destination} replace />;
  }

  return (
    <div className="login-page">
      <ThemeToggle className="tw:absolute tw:top-4 tw:right-4" />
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
              {showPassword ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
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
