import PendingChangeBadge from './PendingChangeBadge';

export default function PendingChangeNotice({ changes, label = 'Alteração solicitada' }) {
  if (!changes?.length) return null;
  return (
    <div className="tw:flex tw:flex-col tw:gap-2" aria-label="Alterações aguardando revisão">
      {changes.map((change) => (
        <div className="panel" key={change.id}>
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            <strong>{label}</strong> <PendingChangeBadge change={change} />
          </div>
          {change.status === 'rejected' && change.reason ? <p>Motivo: {change.reason}</p> : null}
          {change.status === 'pending' ? <p>Os dados atuais permanecem até a aprovação do administrador.</p> : null}
        </div>
      ))}
    </div>
  );
}
