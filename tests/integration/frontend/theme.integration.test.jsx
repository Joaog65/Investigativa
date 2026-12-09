import { jest } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { ThemeProvider } from '@/context/ThemeContext';

const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function beforePaint() {
  document.documentElement.dataset.theme = 'dark';
  // Simula o script real do <head> antes de carregar o CSS e montar o React.
  new Function(script)();
}

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider><App /></ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Tema integrado ao shell e à página de login', () => {
  beforeEach(() => {
    localStorage.clear();
    beforePaint();
    globalThis.fetch = jest.fn(async (url) => ({
      ok: url === '/api/auth/me' || url === '/api/dashboard',
      status: url === '/api/auth/me' || url === '/api/dashboard' ? 200 : 404,
      headers: { get: () => 'application/json' },
      json: async () => url === '/api/auth/me'
        ? { user: { id: 1, display_name: 'Teste', role: 'admin' } }
        : { metrics: {}, activities: [], recent_families: [], recent_investigations: [] },
    }));
  });

  afterEach(() => {
    cleanup();
    delete globalThis.fetch;
    jest.restoreAllMocks();
  });

  test('primeiro acesso é escuro; alterna pelo teclado no topo e restaura antes da montagem', async () => {
    const user = userEvent.setup();
    renderApp('/');
    const toggle = await screen.findByRole('button', { name: 'Ativar tema claro' });
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('investigativa-theme')).toBe('light');
    expect(screen.getByRole('button', { name: 'Ativar tema escuro' })).toHaveAttribute('aria-pressed', 'true');

    cleanup();
    beforePaint();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    renderApp('/login');
    expect(await screen.findByRole('button', { name: 'Ativar tema escuro' })).toBeInTheDocument();
  });

  test('storage bloqueado não impede alternar e novo acesso volta ao escuro', async () => {
    const user = userEvent.setup();
    const get = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    beforePaint();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    renderApp('/');
    await user.click(await screen.findByRole('button', { name: 'Ativar tema claro' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    cleanup();
    beforePaint();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    get.mockRestore();
    set.mockRestore();
  });

  test('valor de preferência inválido não ativa o tema claro', () => {
    localStorage.setItem('investigativa-theme', 'system');
    beforePaint();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  test('script de inicialização precede a folha de estilo e o bundle', () => {
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('<script type="module"'));
  });
});
