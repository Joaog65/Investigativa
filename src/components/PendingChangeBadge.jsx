export default function PendingChangeBadge({ change }) {
  if (!change) return null;
  return (
    <span
      className={`badge ${change.status === 'rejected' ? 'badge--inativa' : 'badge--pending'}`}
      title={change.status === 'rejected' && change.reason ? `Motivo: ${change.reason}` : undefined}
    >
      {change.status === 'rejected' ? 'Solicitação recusada' : 'Pendente de confirmação'}
    </span>
  );
}
