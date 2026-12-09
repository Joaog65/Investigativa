import { createRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import ConfirmModal from '@/components/ConfirmModal';

function FormWithConfirmation() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <>
      <form onSubmit={(event) => { event.preventDefault(); setOpen(true); }}>
        <label htmlFor="family-name">Nome da família</label>
        <input id="family-name" required />
        <Button type="submit">Salvar família</Button>
      </form>
      <ConfirmModal
        open={open}
        title="Revisar cadastro"
        message="Confirma os dados informados?"
        onConfirm={() => { setSaved(true); setOpen(false); }}
        onCancel={() => setOpen(false)}
      />
      <output aria-label="Resultado">{saved ? 'Cadastro confirmado' : 'Sem alteração'}</output>
    </>
  );
}

describe('Base de UI integrada ao legado', () => {
  test('novo Button submete formulário e confirma com o modal existente', async () => {
    const user = userEvent.setup();
    render(<FormWithConfirmation />);

    await user.type(screen.getByLabelText('Nome da família'), 'Família Teste');
    await user.click(screen.getByRole('button', { name: 'Salvar família' }));
    expect(screen.getByText('Revisar cadastro')).toBeInTheDocument();
    expect(screen.getByLabelText('Resultado')).toHaveTextContent('Sem alteração');

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByLabelText('Resultado')).toHaveTextContent('Cadastro confirmado');
    expect(screen.queryByText('Revisar cadastro')).not.toBeInTheDocument();
  });

  test('cancelar por teclado no modal legado não confirma a ação', async () => {
    const user = userEvent.setup();
    render(<FormWithConfirmation />);

    await user.type(screen.getByLabelText('Nome da família'), 'Família Teste');
    await user.click(screen.getByRole('button', { name: 'Salvar família' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByText('Revisar cadastro')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Resultado')).toHaveTextContent('Sem alteração');
  });

  test('Button composto com Link navega sem criar botão aninhado', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<Button asChild><Link to="/familias">Ver famílias</Link></Button>} />
          <Route path="/familias" element={<h1>Famílias cadastradas</h1>} />
        </Routes>
      </MemoryRouter>
    );

    const link = screen.getByRole('link', { name: 'Ver famílias' });
    expect(link).toHaveAttribute('data-slot', 'button');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await user.click(link);
    expect(screen.getByRole('heading', { name: 'Famílias cadastradas' })).toBeInTheDocument();
  });

  test('suporta ref no React 18, foco e bloqueio de botão desabilitado', async () => {
    const user = userEvent.setup();
    const ref = createRef();
    render(
      <form>
        <Button ref={ref} type="button">Primeira ação</Button>
        <Button type="submit" disabled>Salvar indisponível</Button>
      </form>
    );

    await user.tab();
    expect(ref.current).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Salvar indisponível' })).toBeDisabled();
    expect(ref.current).toHaveClass('tw:bg-primary', 'tw:text-primary-foreground');
  });
});
