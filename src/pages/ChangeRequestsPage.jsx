import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { useChangeRequests } from '../hooks/useChangeRequests';
import ChangeRequestFields from '../components/ChangeRequestFields';

const STATUS = { pending: 'Pendente de confirmação', approved: 'Aprovada', rejected: 'Recusada' };
const ACTIONS = { POST: 'Criação', PUT: 'Alteração', PATCH: 'Alteração', DELETE: 'Exclusão' };
const MODULES = {
  families: 'Famílias', members: 'Membros', roles: 'Cargos', relations: 'Relações',
  products: 'Produtos', vehicles: 'Veículos', investigations: 'Investigações',
};

function operationLabel(operation) {
  const [method, url] = operation.split(' ');
  const module = url?.startsWith('/products/categories') ? 'Categorias de produtos' : MODULES[url?.split('/')[1]];
  const special = [
    ['/archive', 'Arquivamento'], ['/restore', 'Restauração'], ['/close', 'Encerramento'],
    ['/end', 'Encerramento'], ['/reorder', 'Reordenação'], ['/photo', 'Foto'],
    ['/logo', 'Logotipo'], ['/photos', 'Fotos'], ['/attachments', 'Anexos'],
    ['/notes', 'Anotação'],
  ].find(([suffix]) => url?.endsWith(suffix));
  return `${special?.[1] || ACTIONS[method] || 'Ação'} · ${module || 'Registro'}`;
}

export default function ChangeRequestsPage() {
  const { user, requests, selected, loading, saving, error, reason, setReason, review, lookups } = useChangeRequests();
  if (loading) return <div className="loading"><div className="spinner" />Carregando solicitações...</div>;
  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Solicitações de alteração</h1>
          <p>Analise os campos antes de aplicar qualquer mudança.</p>
        </div>
        {selected ? <Link to="/solicitacoes" className="button">Voltar à lista</Link> : null}
      </div>
      {error ? <div role="alert" className="notification notification--error">{error}</div> : null}
      {selected ? (
        <section className="panel" aria-label="Detalhes da solicitação">
          <h2>{operationLabel(selected.operation)}</h2>
          <p><strong>{STATUS[selected.status]}</strong> · solicitante: {selected.requester_name || `#${selected.requested_by}`}</p>
          {selected.reason ? <p>Motivo da decisão: {selected.reason}</p> : null}
          <ChangeRequestFields change={selected} lookups={lookups} />
          {user?.role === 'admin' && selected.status === 'pending' ? (
            <div className="tw:flex tw:flex-col tw:gap-3">
              <label htmlFor="review-reason">Motivo da decisão (opcional)</label>
              <textarea id="review-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
              <div className="tw:flex tw:gap-2">
                <Button type="button" disabled={saving} onClick={() => review('approve')}>Aprovar e aplicar</Button>
                <Button type="button" variant="outline" disabled={saving} onClick={() => review('reject')}>Recusar</Button>
              </div>
            </div>
          ) : null}
        </section>
      ) : requests.length ? (
        <div className="tw:flex tw:flex-col tw:gap-3">
          {requests.map((item) => (
            <Link to={`/solicitacoes/${item.id}`} className="panel" key={item.id}>
              <strong>#{item.id} · {operationLabel(item.operation)}</strong>
              <p>{STATUS[item.status]} · {item.requester_name || `#${item.requested_by}`}</p>
            </Link>
          ))}
        </div>
      ) : <div className="panel empty-state">Nenhuma solicitação encontrada.</div>}
    </>
  );
}
