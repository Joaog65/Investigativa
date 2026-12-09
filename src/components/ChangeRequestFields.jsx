const LABELS = {
  name: 'Nome', nickname: 'Vulgo', full_name: 'Nome completo',
  display_name: 'Nome de exibição', description: 'Descrição', status: 'Status',
  founded_on: 'Data de fundação', territory: 'Território', observations: 'Observações',
  location_name: 'Localização', coordinates: 'Coordenadas', location_notes: 'Detalhes do local',
  leader_member_id: 'Líder', vice_leader_member_id: 'Vice-líder',
  family_id: 'Família', family_a_id: 'Família A', family_b_id: 'Família B',
  member_id: 'Membro', owner_member_id: 'Proprietário', role_id: 'Cargo',
  category_id: 'Categoria', category: 'Categoria', type: 'Tipo',
  title: 'Título', investigation_date: 'Data da investigação',
  started_on: 'Início', joined_on: 'Entrada', left_on: 'Saída',
  leave_reason: 'Motivo da saída', reason: 'Motivo', notes: 'Anotações',
  note: 'Anotação', exceptions: 'Exceções', is_active: 'Vigente',
  server_ids: 'IDs no servidor', ids: 'Ordem dos cargos',
  membership: 'Vínculo inicial', involvement: 'Participação',
  price_street: 'Preço de pista', price_partner: 'Preço de parceria',
  plate: 'Placa', captions: 'Legendas', price: 'Preço',
  category_name: 'Categoria', location_category: 'Tipo de local', evidence: 'Evidência',
  archived_at: 'Arquivado em', original_name: 'Nome do arquivo',
};

const SNAPSHOT_FIELDS = Object.keys(LABELS).filter((key) =>
  !['membership', 'ids', 'captions', 'server_ids', 'evidence'].includes(key)
);

const VALUES = {
  ativa: 'Ativa', inativa: 'Inativa', dissolvida: 'Dissolvida',
  ativo: 'Ativo', afastado: 'Afastado', expulso: 'Expulso',
  alianca: 'Aliança', rivalidade: 'Rivalidade', neutralidade: 'Neutralidade',
  aberta: 'Aberta', em_andamento: 'Em andamento', encerrada: 'Encerrada',
  saiu: 'Saiu', desapareceu: 'Desapareceu', outro: 'Outro',
};

function labelFor(key) {
  return LABELS[key] || key.replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase());
}

function valueFor(key, value, lookups) {
  if (value === null || value === undefined || value === '') return 'Não informado';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (Array.isArray(value)) return value.length ? value.map((item) => valueFor(key === 'ids' ? 'role_id' : key, item, lookups)).join(', ') : 'Nenhum';
  if (typeof value === 'object') return null;
  const references = {
    family_id: ['families', 'name'], family_a_id: ['families', 'name'],
    family_b_id: ['families', 'name'], leader_member_id: ['members', 'nickname'],
    vice_leader_member_id: ['members', 'nickname'], member_id: ['members', 'nickname'],
    owner_member_id: ['members', 'nickname'], role_id: ['roles', 'name'],
    category_id: ['categories', 'name'],
  };
  if (references[key]) {
    const [group, name] = references[key];
    return lookups[group]?.find((item) => Number(item.id) === Number(value))?.[name] || `#${value}`;
  }
  return VALUES[value] || String(value);
}

function FieldRows({ payload, snapshot, lookups, prefix = '' }) {
  return Object.entries(payload || {}).map(([key, value]) => {
    const label = prefix ? `${prefix} — ${labelFor(key)}` : labelFor(key);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return <FieldRows key={label} payload={value} snapshot={snapshot?.[key]} lookups={lookups} prefix={label} />;
    }
    const previous = snapshot?.[key];
    const changed = snapshot && previous !== undefined && JSON.stringify(previous) !== JSON.stringify(value);
    return (
      <div key={label} className="tw:grid tw:gap-1 tw:border-b tw:border-border tw:py-2 tw:sm:grid-cols-[minmax(140px,1fr)_2fr]">
        <dt className="tw:font-medium tw:text-muted-foreground">{label}</dt>
        <dd className="tw:m-0 tw:break-words">
          {changed ? <span className="tw:mr-2 tw:text-muted-foreground">Atual: {valueFor(key, previous, lookups)} →</span> : null}
          <span>{valueFor(key, value, lookups)}</span>
        </dd>
      </div>
    );
  });
}

export default function ChangeRequestFields({ change, lookups }) {
  const removing = change.operation.startsWith('DELETE ');
  const hasPayload = Object.keys(change.payload || {}).length > 0;
  const payload = hasPayload
    ? change.payload
    : Object.fromEntries(SNAPSHOT_FIELDS
      .filter((key) => change.snapshot?.[key] !== undefined)
      .map((key) => [key, change.snapshot[key]]));
  return (
    <>
      <h3>{removing ? 'Registro a excluir' : hasPayload ? 'Campos propostos' : 'Registro afetado'}</h3>
      <dl className="tw:my-2">
        <FieldRows payload={payload} snapshot={removing ? null : change.snapshot} lookups={lookups} />
      </dl>
      {removing ? <p>Esta ação será aplicada somente após a aprovação.</p> : null}
      {change.files?.length ? (
        <div className="tw:flex tw:flex-col tw:gap-3">
          <h3>Arquivos propostos</h3>
          {change.files.map((file) => (
            <div className="panel" key={file.filename}>
              <strong>{file.originalname}</strong> · {Math.ceil(file.size / 1024)} KB
              {change.status === 'pending' ? (
                <img
                  src={`/api/change-requests/${change.id}/files/${encodeURIComponent(file.filename)}`}
                  alt={`Prévia de ${file.originalname}`}
                  className="tw:mt-2 tw:block tw:max-h-48 tw:max-w-full tw:rounded-md"
                />
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
