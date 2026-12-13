import { jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';

const REQUEST = {
  id: 7, operation: 'POST /families/', status: 'pending', payload: { name: 'Família de Teste' },
  files: [], requested_by: 2, requester_name: 'Investigador Teste', reason: null,
};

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

describe('Páginas reais integradas ao fluxo de solicitações', () => {
  let role;
  let status;
  let submitted;

  beforeEach(() => {
    role = 'user';
    status = 'pending';
    submitted = false;
    globalThis.fetch = jest.fn(async (input, options = {}) => {
      const url = new URL(input, 'http://localhost');
      let body;
      let code = 200;
      if (url.pathname === '/api/auth/me') body = { user: { id: role === 'admin' ? 1 : 2, display_name: 'Teste', role } };
      else if (url.pathname === '/api/members') body = [];
      else if (url.pathname === '/api/families' && options.method === 'POST') {
        submitted = true;
        body = { request_id: 7, status: 'pending' };
        code = 202;
      } else if (url.pathname === '/api/families') body = [];
      else if (url.pathname === '/api/change-requests') body = submitted || role === 'admin' ? [{ ...REQUEST, status }] : [];
      else if (url.pathname === '/api/change-requests/7') body = { ...REQUEST, status };
      else if (url.pathname === '/api/change-requests/7/approve') {
        status = 'approved';
        body = { status, result: { id: 3 } };
      } else throw new Error(`Fronteira HTTP imprevista: ${url.pathname}`);
      return {
        ok: code < 400, status: code, headers: { get: () => 'application/json' },
        json: async () => body,
      };
    });
  });

  afterEach(() => {
    delete globalThis.fetch;
    jest.restoreAllMocks();
  });

  test('usuário comum vê sua família proposta no módulo, sem acesso à fila do admin', async () => {
    const user = userEvent.setup();
    renderApp('/familias/nova');
    await user.type(await screen.findByLabelText('Nome *'), 'Família de Teste');
    await user.click(screen.getByRole('button', { name: 'Criar família' }));
    expect(await screen.findByText('Pendente de confirmação')).toBeInTheDocument();
    expect(screen.getByText(/Família de Teste/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Solicitações' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Família de Teste/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprovar e aplicar' })).not.toBeInTheDocument();
  });

  test('usuário comum não consegue abrir a fila por URL direta', async () => {
    renderApp('/solicitacoes/7');
    expect(await screen.findByRole('heading', { name: 'Famílias e Organizações' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Solicitações de alteração' })).not.toBeInTheDocument();
  });

  test('recusa é exibida junto da família proposta, não como registro aprovado', async () => {
    role = 'user';
    submitted = true;
    status = 'rejected';
    renderApp('/familias');
    expect(await screen.findByText('Solicitação recusada')).toBeInTheDocument();
    expect(screen.getByText('Família de Teste')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Família de Teste/ })).not.toBeInTheDocument();
  });

  test('admin analisa e aprova da própria fila', async () => {
    role = 'admin';
    const user = userEvent.setup();
    renderApp('/solicitacoes/7');
    const details = await screen.findByRole('region', { name: 'Detalhes da solicitação' });
    expect(within(details).getByText('Nome')).toBeInTheDocument();
    expect(within(details).getByText('Família de Teste')).toBeInTheDocument();
    expect(within(details).queryByText(/"name":/)).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Aprovar e aplicar' }));
    expect(await screen.findByText('Aprovada')).toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/change-requests/7/approve', expect.objectContaining({ method: 'POST' }));
  });
});
