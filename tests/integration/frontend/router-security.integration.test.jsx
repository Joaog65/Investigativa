import { jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import App from '../../../src/App.jsx';
import { AuthProvider } from '../../../src/context/AuthContext.jsx';
import { ToastProvider } from '../../../src/context/ToastContext.jsx';
import { ThemeProvider } from '../../../src/context/ThemeContext.jsx';

const USER = { id: 1, username: 'admin', display_name: 'Admin Teste', role: 'admin' };
const FAMILY = {
  id: 42, name: 'Família Segurança', status: 'ativa', member_count: 0, relation_count: 0,
  active_members: [], past_members: [], products: [], relations: [], attachments: [], audit: [],
};

function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="URL atual">{location.pathname}{location.search}</output>
      <button onClick={() => navigate(-1)}>Voltar no histórico de teste</button>
    </>
  );
}

function renderApp(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider><App /><LocationProbe /></ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('React Router 7 integrado às páginas e autenticação existentes', () => {
  let signedIn;
  let unhandled;

  beforeEach(() => {
    signedIn = false;
    unhandled = [];
    // Apenas a fronteira HTTP é simulada. Páginas, providers, hooks e rotas são reais.
    globalThis.fetch = jest.fn(async (input, options = {}) => {
      const url = new URL(input, 'http://localhost');
      const respond = (body, status = 200) => ({
        ok: status >= 200 && status < 300,
        status,
        headers: { get: () => 'application/json' },
        json: async () => body,
      });
      if (url.pathname === '/api/auth/me') {
        return signedIn ? respond({ user: USER }) : respond({ message: 'Autenticação necessária.' }, 401);
      }
      if (url.pathname === '/api/auth/login') {
        const credentials = JSON.parse(options.body);
        if (credentials.username !== 'admin' || credentials.password !== 'investigativa') {
          return respond({ message: 'Usuário ou senha inválidos.' }, 401);
        }
        signedIn = true;
        return respond({ user: USER });
      }
      if (url.pathname === '/api/dashboard') {
        return respond({ metrics: {}, activities: [], recent_families: [], recent_investigations: [] });
      }
      if (url.pathname === '/api/families') return respond([FAMILY]);
      if (url.pathname === '/api/families/42') return respond(FAMILY);
      if (url.pathname === '/api/search') {
        return respond({ families: [FAMILY], members: [], products: [], relations: [], investigations: [] });
      }
      if (['/api/products', '/api/vehicles', '/api/investigations'].includes(url.pathname)) return respond([]);
      unhandled.push(url.pathname);
      throw new Error(`Endpoint não previsto no teste: ${url.pathname}`);
    });
  });

  afterEach(() => {
    delete globalThis.fetch;
    jest.restoreAllMocks();
    expect(unhandled).toEqual([]);
  });

  test('rota protegida leva ao login e retorna ao destino depois da autenticação', async () => {
    const user = userEvent.setup();
    renderApp('/familias');
    await screen.findByRole('button', { name: 'Acessar sistema' });
    expect(screen.getByLabelText('URL atual')).toHaveTextContent('/login');

    await user.type(screen.getByLabelText('Usuário'), 'admin');
    await user.type(screen.getByLabelText('Senha'), 'investigativa');
    await user.click(screen.getByRole('button', { name: 'Acessar sistema' }));

    await screen.findByRole('heading', { name: 'Famílias e Organizações' });
    expect(screen.getByLabelText('URL atual')).toHaveTextContent('/familias');
  });

  test('acesso direto ao detalhe preserva parâmetro e consulta a entidade correta', async () => {
    signedIn = true;
    renderApp('/familias/42');
    await screen.findByText(FAMILY.name, { selector: '.detail-hero__title' });
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/families/42', expect.any(Object));
    expect(screen.getByLabelText('URL atual')).toHaveTextContent('/familias/42');
  });

  test('credenciais inválidas permanecem no login sem liberar uma rota protegida', async () => {
    const user = userEvent.setup();
    renderApp('/familias');
    await user.type(await screen.findByLabelText('Usuário'), 'admin');
    await user.type(screen.getByLabelText('Senha'), 'senha-incorreta');
    await user.click(screen.getByRole('button', { name: 'Acessar sistema' }));

    await screen.findByText('Usuário ou senha inválidos.');
    expect(screen.getByLabelText('URL atual')).toHaveTextContent('/login');
    expect(screen.getByRole('button', { name: 'Acessar sistema' })).toBeEnabled();
    expect(screen.queryByRole('heading', { name: 'Famílias e Organizações' })).not.toBeInTheDocument();
  });

  test('busca, link de detalhe e voltar preservam query string e histórico', async () => {
    signedIn = true;
    const user = userEvent.setup();
    renderApp('/familias');
    await screen.findByRole('heading', { name: 'Famílias e Organizações' });

    const term = 'Segurança + teste';
    await user.type(screen.getByRole('searchbox', { name: 'Pesquisa global' }), `${term}{Enter}`);
    await screen.findByRole('heading', { name: 'Resultados da busca' });
    expect(screen.getByLabelText('URL atual')).toHaveTextContent(`/busca?q=${encodeURIComponent(term)}`);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/search?${new URLSearchParams({ q: term })}`, expect.any(Object)
    ));

    await user.click(await screen.findByRole('link', { name: new RegExp(FAMILY.name) }));
    await screen.findByText(FAMILY.name, { selector: '.detail-hero__title' });
    await user.click(screen.getByRole('button', { name: 'Voltar no histórico de teste' }));
    await screen.findByRole('heading', { name: 'Resultados da busca' });
    expect(screen.getByLabelText('URL atual')).toHaveTextContent(`/busca?q=${encodeURIComponent(term)}`);
  });

  test('rota desconhecida e login de usuário autenticado retornam ao dashboard', async () => {
    signedIn = true;
    const view = renderApp('/rota-inexistente');
    await screen.findByRole('heading', { name: 'Bem-vindo, Admin' });
    expect(screen.getByLabelText('URL atual')).toHaveTextContent('/');
    view.unmount();

    renderApp('/login');
    await screen.findByRole('heading', { name: 'Bem-vindo, Admin' });
    expect(screen.getByLabelText('URL atual')).toHaveTextContent('/');
  });
});
