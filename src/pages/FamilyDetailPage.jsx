import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  fetchFamily, deleteFamily, restoreFamily,
  fetchProducts, createProduct, updateProduct, deleteProduct, uploadProductPhoto,
  fetchVehicles, createVehicle, updateVehicle, deleteVehicle, uploadVehiclePhoto,
  uploadFamilyPhotos, deleteFamilyPhoto,
  fetchInvestigations,
} from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import Lightbox from '../components/Lightbox';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useModuleChanges, pendingFor } from '../hooks/useModuleChanges';
import PendingChangeBadge from '../components/PendingChangeBadge';
import PendingChangeNotice from '../components/PendingChangeNotice';

const TABS = [
  ['overview', 'Visão geral'],
  ['members', 'Membros'],
  ['hierarchy', 'Hierarquia'],
  ['products', 'Catálogo'],
  ['prices_street', 'Preço de pista'],
  ['prices_partner', 'Preço de parceria'],
  ['vehicles', 'Carros'],
  ['relations', 'Alianças e rivalidades'],
  ['location', 'Localização e QG'],
  ['investigations', 'Investigações'],
  ['observations', 'Observações'],
];

const PHOTO_CATEGORIES = [
  ['localizacao', 'Localização'],
  ['qg_fachada', 'QG — fachada'],
  ['qg_interna', 'QG — interno'],
  ['territorio', 'Território'],
  ['veiculos', 'Veículos'],
  ['outros', 'Outros'],
];

function formatDate(value) {
  if (!value) return '—';
  return value.split(' ')[0].split('-').reverse().join('/');
}

function EmptyHint({ children }) {
  return <p style={{ color: 'var(--text-secondary)' }}>{children}</p>;
}

export default function FamilyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notifyError, notifySuccess } = useToast();
  const { user } = useAuth();
  const { changes: familyChanges } = useModuleChanges('families');
  const { changes: productChanges } = useModuleChanges('products');
  const { changes: vehicleChanges } = useModuleChanges('vehicles');

  const [family, setFamily] = useState(null);
  const [products, setProducts] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [investigations, setInvestigations] = useState([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  // Arquivamento
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Produtos
  const [productModal, setProductModal] = useState(null); // {id?, name, description, category, price_street, price_partner}
  const [productPhoto, setProductPhoto] = useState(null);
  const [productDeleteTarget, setProductDeleteTarget] = useState(null);

  // Carros
  const [vehicleModal, setVehicleModal] = useState(null); // {id?, plate, owner_member_id}
  const [vehiclePhoto, setVehiclePhoto] = useState(null);
  const [vehicleDeleteTarget, setVehicleDeleteTarget] = useState(null);

  // Fotos localização/QG
  const [photoCategory, setPhotoCategory] = useState('localizacao');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const load = () => {
    fetchFamily(id).then(setFamily).catch((err) => setError(err.message));
    fetchProducts({ family: id }).then(setProducts).catch(() => {});
    fetchVehicles({ family: id }).then(setVehicles).catch(() => {});
    fetchInvestigations({ family: id, sort: 'recent' }).then(setInvestigations).catch(() => {});
  };

  useEffect(load, [id]);

  if (error) return <div className="notification notification--error">{error}</div>;
  if (!family) return <div className="loading"><div className="spinner" />Carregando...</div>;

  const isArchived = Boolean(family.archived_at);
  const relationsByType = family.relations.reduce((acc, relation) => {
    (acc[relation.type] = acc[relation.type] || []).push(relation);
    return acc;
  }, {});

  const photoGroups = PHOTO_CATEGORIES.map(([key, label]) => ({
    key,
    label,
    photos: family.attachments.filter((attachment) => (attachment.category || 'outros') === key),
  }));
  const allPhotos = family.attachments;

  // ===== Ações =====
  const handleArchive = async () => {
    try {
      const result = await deleteFamily(id);
      notifySuccess(result.archived ? 'Família arquivada.' : 'Família excluída.');
      setArchiveOpen(false);
      navigate('/familias');
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleRestore = async () => {
    try {
      await restoreFamily(id);
      notifySuccess('Família restaurada.');
      load();
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleSaveProduct = async () => {
    try {
      if (productPhoto && user?.role !== 'admin') {
        const original = products.find((item) => item.id === productModal.id);
        const fields = ['name', 'description', 'category_id', 'price_street', 'price_partner'];
        if (!original || fields.some((field) => String(productModal[field] || '') !== String(original[field] || ''))) {
          notifyError('Solicite o cadastro ou a edição sem foto; após a aprovação, envie a foto separadamente.');
          return;
        }
        await uploadProductPhoto(productModal.id, productPhoto);
        return;
      }
      let productId;
      if (productModal.id) {
        await updateProduct(productModal.id, productModal);
        productId = productModal.id;
      } else {
        const created = await createProduct({ ...productModal, family_id: Number(id) });
        productId = created.id;
      }
      if (productPhoto) await uploadProductPhoto(productId, productPhoto);
      notifySuccess(productModal.id ? 'Produto atualizado.' : 'Produto cadastrado.');
      setProductModal(null);
      setProductPhoto(null);
      load();
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleDeleteProduct = async () => {
    try {
      await deleteProduct(productDeleteTarget.id);
      notifySuccess('Produto excluído.');
      setProductDeleteTarget(null);
      load();
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleSaveVehicle = async () => {
    try {
      if (vehiclePhoto && user?.role !== 'admin') {
        const original = vehicles.find((item) => item.id === vehicleModal.id);
        const fields = ['plate', 'owner_member_id'];
        if (!original || fields.some((field) => String(vehicleModal[field] || '') !== String(original[field] || ''))) {
          notifyError('Solicite o cadastro ou a edição sem foto; após a aprovação, envie a foto separadamente.');
          return;
        }
        await uploadVehiclePhoto(vehicleModal.id, vehiclePhoto);
        return;
      }
      let vehicleId;
      if (vehicleModal.id) {
        await updateVehicle(vehicleModal.id, vehicleModal);
        vehicleId = vehicleModal.id;
      } else {
        const created = await createVehicle({ ...vehicleModal, family_id: Number(id) });
        vehicleId = created.id;
      }
      if (vehiclePhoto) await uploadVehiclePhoto(vehicleId, vehiclePhoto);
      notifySuccess(vehicleModal.id ? 'Carro atualizado.' : 'Carro cadastrado.');
      setVehicleModal(null);
      setVehiclePhoto(null);
      load();
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleDeleteVehicle = async () => {
    try {
      await deleteVehicle(vehicleDeleteTarget.id);
      notifySuccess('Carro excluído.');
      setVehicleDeleteTarget(null);
      load();
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleUploadPhotos = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setUploadingPhotos(true);
    try {
      await uploadFamilyPhotos(id, files, photoCategory);
      notifySuccess('Fotos adicionadas à galeria.');
      load();
    } catch (err) {
      notifyError(err.message);
    } finally {
      setUploadingPhotos(false);
      event.target.value = '';
    }
  };

  const handleDeletePhoto = async (attachmentId) => {
    try {
      await deleteFamilyPhoto(attachmentId);
      notifySuccess('Foto removida.');
      load();
    } catch (err) {
      notifyError(err.message);
    }
  };

  const openLightboxFrom = (photos, localIndex) => {
    const photoId = photos[localIndex].id;
    setLightboxIndex(allPhotos.findIndex((photo) => photo.id === photoId));
  };

  // ===== Abas =====
  const renderOverview = (
    <>
      <div className="detail-hero">
        {family.logo_path ? (
          <img src={family.logo_path} alt="" className="detail-hero__logo" />
        ) : (
          <div className="detail-hero__logo detail-hero__logo--empty">
            {family.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <div className="detail-hero__title">
            {family.name} <StatusBadge value={family.status} />
            {isArchived && <span className="badge badge--encerrada">Arquivada</span>}
          </div>
          <div className="detail-hero__meta">
            {family.territory && <span>⌖ {family.territory}</span>}
            {family.location_name && <span>⌂ {family.location_name}</span>}
          </div>
          {family.description && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 10, marginBottom: 0 }}>
              {family.description}
            </p>
          )}
          <div className="overview-stats">
            <div className="overview-stat">
              <div className="overview-stat__value">{family.member_count}</div>
              <div className="overview-stat__label">Membros</div>
            </div>
            <div className="overview-stat">
              <div className="overview-stat__value">{products.length}</div>
              <div className="overview-stat__label">Produtos</div>
            </div>
            <div className="overview-stat">
              <div className="overview-stat__value">{family.relation_count}</div>
              <div className="overview-stat__label">Relações</div>
            </div>
            <div className="overview-stat">
              <div className="overview-stat__value">{allPhotos.length}</div>
              <div className="overview-stat__label">Fotos</div>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="panel">
          <div className="panel__title">Liderança</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Líder:</span>{' '}
              {family.leader_member_id ? (
                <Link to={`/membros/${family.leader_member_id}`}>{family.leader_nickname}</Link>
              ) : '—'}
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Vice-líder:</span>{' '}
              {family.vice_leader_member_id ? (
                <Link to={`/membros/${family.vice_leader_member_id}`}>
                  {family.active_members.find((m) => m.member_id === family.vice_leader_member_id)?.nickname || `#${family.vice_leader_member_id}`}
                </Link>
              ) : '—'}
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Coordenadas:</span>{' '}
              {family.coordinates ? <span className="mono">{family.coordinates}</span> : '—'}
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel__title">Alianças vigentes</div>
          {family.relations.some((relation) => relation.is_active && relation.type === 'alianca') ? (
            family.relations.filter((relation) => relation.is_active && relation.type === 'alianca').map((relation) => {
              const other = relation.family_a_id === family.id ? relation.family_b_name : relation.family_a_name;
              return (
                <Link key={relation.id} to={`/relacoes/${relation.id}`} className="relation-row">
                  <span className="relation-row__families">{other}</span>
                </Link>
              );
            })
          ) : (
            <EmptyHint>Nenhuma aliança vigente.</EmptyHint>
          )}
        </div>
      </div>
    </>
  );

  const renderMembers = (
    <>
      <div className="panel">
        <div className="panel__title">
          <span>Membros atuais ({family.active_members.length})</span>
          <Link to={`/membros?family=${id}`} style={{ fontSize: 11 }}>ver na lista de membros</Link>
        </div>
        {family.active_members.length ? (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr><th>Membro</th><th>Cargo</th></tr>
              </thead>
              <tbody>
                {family.active_members.map((member) => (
                  <tr key={member.membership_id}>
                    <td>
                      <Link to={`/membros/${member.member_id}`} style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-primary)' }}>
                        {member.photo_path ? (
                          <img src={member.photo_path} alt="" className="table-avatar" />
                        ) : (
                          <div className="table-avatar avatar--empty">{member.nickname.charAt(0).toUpperCase()}</div>
                        )}
                        <strong>{member.nickname}</strong>
                        {member.full_name && <span style={{ color: 'var(--text-muted)' }}>{member.full_name}</span>}
                      </Link>
                    </td>
                    <td>{member.role_name || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyHint>Nenhum membro vinculado.</EmptyHint>
        )}
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel__title">Membros passados ({family.past_members.length})</div>
        {family.past_members.length ? (
          <table style={{ fontSize: 13 }}>
            <tbody>
              {family.past_members.map((member) => (
                <tr key={member.membership_id}>
                  <td>
                    <Link to={`/membros/${member.member_id}`} style={{ color: 'var(--text-primary)' }}>
                      <strong>{member.nickname}</strong>
                    </Link>
                  </td>
                  <td style={{ color: 'var(--text-muted)' }}>{member.role_name || '—'}</td>
                  <td>
                    {member.leave_reason === 'expulso' && <span className="badge badge--expulso">Expulso</span>}
                    {member.leave_reason === 'saiu' && <span className="badge badge--neutralidade">Saiu</span>}
                    {member.leave_reason === 'desapareceu' && <span className="badge badge--desaparecido">Desapareceu</span>}
                    {(!member.leave_reason || member.leave_reason === 'outro') && <span className="badge badge--encerrada">Encerrado</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyHint>Nenhum histórico de saídas.</EmptyHint>
        )}
      </div>
    </>
  );

  const renderHierarchy = (
    <div className="panel">
      <div className="panel__title">Hierarquia atual (topo → base)</div>
      {family.active_members.length ? (
        family.active_members.map((member) => (
          <div className="relation-row" key={member.membership_id}>
            <span className="mono" style={{ width: 26 }}>{member.role_level ?? '—'}</span>
            <Link to={`/membros/${member.member_id}`} style={{ color: 'var(--text-primary)', flex: 1 }}>
              <strong>{member.nickname}</strong>
            </Link>
            <span style={{ color: 'var(--text-secondary)' }}>{member.role_name || 'sem cargo'}</span>
          </div>
        ))
      ) : (
        <EmptyHint>Nenhum membro vinculado.</EmptyHint>
      )}
      <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 10 }}>
        Cargos são gerenciados em <Link to="/cargos">Cargos</Link> e definidos por vínculo no perfil de cada membro.
      </p>
    </div>
  );

  const renderProducts = (
    <div className="panel">
      <div className="panel__title">
        <span>Catálogo exclusivo da família ({products.length})</span>
        {!isArchived && (
          <button
            className="button button--sm button--primary"
            onClick={() => {
              setProductModal({ id: null, name: '', description: '', category: '', price_street: '', price_partner: '' });
              setProductPhoto(null);
            }}
          >
            + Novo produto
          </button>
        )}
      </div>
      {products.length || productChanges.some((change) => change.operation === 'POST /products/' && Number(change.payload.family_id) === Number(id)) ? (
        <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
          {productChanges.filter((change) => change.operation === 'POST /products/' && Number(change.payload.family_id) === Number(id)).map((change) => (
            <div className="product-card" key={`proposal-${change.id}`}>
              <div className="product-card__body">
                <div className="product-card__name">{change.payload.name || 'Novo produto'}</div>
                <PendingChangeBadge change={change} />
                {change.status === 'rejected' && change.reason ? <p>Motivo: {change.reason}</p> : null}
              </div>
            </div>
          ))}
          {products.map((product) => (
            <div className="product-card" key={product.id}>
              <div
                className="product-card__photo"
                onClick={() => product.photo_path && window.open(product.photo_path, '_blank')}
              >
                {product.photo_path ? <img src={product.photo_path} alt={product.name} /> : '▣'}
              </div>
              <div className="product-card__body">
                <div className="product-card__name">{product.name}</div>
                {pendingFor(productChanges.filter((change) => !change.operation.includes('/categories/')), product.id).map((change) =>
                  <PendingChangeBadge key={change.id} change={change} />
                )}
                {product.price_street && <div className="product-card__price">Pista: R$ {product.price_street}</div>}
                {product.price_partner && (
                  <div className="product-card__price" style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                    Parceria: R$ {product.price_partner}
                  </div>
                )}
                {product.category && <div className="product-card__meta">{product.category}</div>}
                {product.description && <div className="product-card__desc">{product.description}</div>}
              </div>
              {!isArchived && (
                <div className="product-card__actions">
                  <button
                    className="button button--sm"
                    onClick={() => {
                      setProductModal({
                        id: product.id,
                        name: product.name,
                        description: product.description || '',
                        category: product.category || '',
                        category_id: product.category_id || '',
                        price_street: product.price_street || '',
                        price_partner: product.price_partner || '',
                      });
                      setProductPhoto(null);
                    }}
                  >
                    Editar
                  </button>
                  <button className="button button--sm button--danger" onClick={() => setProductDeleteTarget(product)}>
                    Excluir
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyHint>Nenhum produto cadastrado para esta família.</EmptyHint>
      )}
    </div>
  );

  const renderPriceTable = (priceKey, label) => {
    const priced = products.filter((product) => product[priceKey]);
    return (
      <div className="panel">
        <div className="panel__title">
          <span>{label} ({priced.length})</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Tabela de preços desta família</span>
        </div>
        {priced.length ? (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Categoria</th>
                  <th>{label}</th>
                  {!isArchived && <th />}
                </tr>
              </thead>
              <tbody>
                {priced.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong></td>
                    <td>{product.category || '—'}</td>
                    <td className="mono">R$ {product[priceKey]}</td>
                    {!isArchived && (
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="button button--sm"
                          onClick={() => {
                            setProductModal({
                              id: product.id,
                              name: product.name,
                              description: product.description || '',
                              category: product.category || '',
                              category_id: product.category_id || '',
                              price_street: product.price_street || '',
                              price_partner: product.price_partner || '',
                            });
                            setProductPhoto(null);
                          }}
                        >
                          Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyHint>
            Nenhum produto com {label.toLowerCase()} cadastrado. Abra a aba Catálogo, edite um produto e preencha este valor.
          </EmptyHint>
        )}
      </div>
    );
  };

  const renderVehicles = (
    <div className="panel">
      <div className="panel__title">
        <span>Carros da família ({vehicles.length})</span>
        {!isArchived && (
          <button
            className="button button--sm button--primary"
            onClick={() => {
              setVehicleModal({ id: null, plate: '', owner_member_id: '' });
              setVehiclePhoto(null);
            }}
          >
            + Novo carro
          </button>
        )}
      </div>
      {vehicles.length || vehicleChanges.some((change) => change.operation === 'POST /vehicles/' && Number(change.payload.family_id) === Number(id)) ? (
        <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
          {vehicleChanges.filter((change) => change.operation === 'POST /vehicles/' && Number(change.payload.family_id) === Number(id)).map((change) => (
            <div className="product-card" key={`proposal-${change.id}`}>
              <div className="product-card__body">
                <strong>{change.payload.plate || 'Novo carro'}</strong>
                <PendingChangeBadge change={change} />
                {change.status === 'rejected' && change.reason ? <p>Motivo: {change.reason}</p> : null}
              </div>
            </div>
          ))}
          {vehicles.map((vehicle) => (
            <div className="product-card" key={vehicle.id}>
              <div
                className="product-card__photo"
                onClick={() => vehicle.photo_path && window.open(vehicle.photo_path, '_blank')}
              >
                {vehicle.photo_path ? <img src={vehicle.photo_path} alt={vehicle.plate} /> : '▧'}
              </div>
              <div className="product-card__body">
                <div className="product-card__name mono">{vehicle.plate}</div>
                {pendingFor(vehicleChanges, vehicle.id).map((change) => <PendingChangeBadge key={change.id} change={change} />)}
                <div className="product-card__meta">
                  Dono:{' '}
                  {vehicle.owner_member_id ? (
                    <Link to={`/membros/${vehicle.owner_member_id}`}>{vehicle.owner_nickname}</Link>
                  ) : (
                    'não identificado'
                  )}
                </div>
              </div>
              {!isArchived && (
                <div className="product-card__actions">
                  <button
                    className="button button--sm"
                    onClick={() => {
                      setVehicleModal({
                        id: vehicle.id,
                        plate: vehicle.plate,
                        owner_member_id: vehicle.owner_member_id || '',
                      });
                      setVehiclePhoto(null);
                    }}
                  >
                    Editar
                  </button>
                  <button className="button button--sm button--danger" onClick={() => setVehicleDeleteTarget(vehicle)}>
                    Excluir
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyHint>Nenhum carro cadastrado para esta família.</EmptyHint>
      )}
    </div>
  );

  const renderRelations = (
    <div className="panel">
      <div className="panel__title">Todas as relações</div>
      {family.relations.length ? (
        Object.entries(relationsByType).map(([type, relations]) => (
          <div key={type} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, marginBottom: 4 }}><StatusBadge value={type} /></div>
            {relations.map((relation) => {
              const other = relation.family_a_id === family.id ? relation.family_b_name : relation.family_a_name;
              return (
                <Link key={relation.id} to={`/relacoes/${relation.id}`} className="relation-row">
                  <StatusBadge value={relation.is_active ? 'vigente' : 'encerrada'} />
                  <span className="relation-row__families">{other}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 'auto' }}>
                    {relation.started_on ? `desde ${formatDate(relation.started_on)}` : ''}
                  </span>
                </Link>
              );
            })}
          </div>
        ))
      ) : (
        <>
          <EmptyHint>Nenhuma relação registrada.</EmptyHint>
          <Link to="/relacoes/nova" className="button button--primary">Registrar relação</Link>
        </>
      )}
    </div>
  );

  const renderLocation = (
    <>
      <div className="panel">
        <div className="panel__title">Informações do local</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
          <div><span style={{ color: 'var(--text-muted)' }}>Nome da localização:</span> {family.location_name || '—'}</div>
          <div><span style={{ color: 'var(--text-muted)' }}>Território:</span> {family.territory || '—'}</div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Coordenadas:</span>{' '}
            {family.coordinates ? <span className="mono">{family.coordinates}</span> : '—'}
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>Observações do local:</span>
            <div style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', marginTop: 4 }}>
              {family.location_notes || '—'}
            </div>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Link to={`/familias/${id}/editar`} className="button button--sm">Editar informações</Link>
        </div>
      </div>

      {!isArchived && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="panel__title">Adicionar fotos</div>
          <div className="filter-bar" style={{ marginBottom: 10 }}>
            <select value={photoCategory} onChange={(event) => setPhotoCategory(event.target.value)}>
              {PHOTO_CATEGORIES.map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <label className="button button--sm button--primary" style={{ cursor: uploadingPhotos ? 'wait' : 'pointer' }}>
              {uploadingPhotos ? 'Enviando...' : '+ Enviar fotos'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleUploadPhotos}
                style={{ display: 'none' }}
                disabled={uploadingPhotos}
              />
            </label>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, margin: 0 }}>
            As fotos serão categorizadas como "{PHOTO_CATEGORIES.find(([key]) => key === photoCategory)?.[1]}".
          </p>
        </div>
      )}

      {photoGroups.map((group) => (
        group.photos.length > 0 && (
          <div className="panel photo-section" key={group.key} style={{ marginTop: 16 }}>
            <div className="photo-section__title">
              <span>{group.label} ({group.photos.length})</span>
            </div>
            <div className="photo-grid">
              {group.photos.map((photo, index) => (
                <div className="photo-thumb" key={photo.id} onClick={() => openLightboxFrom(group.photos, index)}>
                  <img src={photo.file_path} alt={photo.caption || group.label} />
                  {!isArchived && (
                    <button
                      className="photo-thumb__remove"
                      onClick={(event) => { event.stopPropagation(); handleDeletePhoto(photo.id); }}
                      title="Remover foto"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )
      ))}

      {allPhotos.length === 0 && (
        <div className="panel" style={{ marginTop: 16 }}>
          <EmptyHint>Nenhuma foto de localização/QG cadastrada ainda.</EmptyHint>
        </div>
      )}
    </>
  );

  const renderObservations = (
    <>
      <div className="panel">
        <div className="panel__title">Observações investigativas</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, whiteSpace: 'pre-wrap', margin: 0 }}>
          {family.observations || 'Nenhuma observação registrada. Use "Editar" para adicionar.'}
        </p>
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <div className="panel__title">Histórico de alterações</div>
        {family.audit.length ? (
          family.audit.slice(0, 15).map((entry) => (
            <div className="activity-item" key={entry.id}>
              <div>
                <strong>{entry.action}</strong> {entry.detail && <span style={{ color: 'var(--text-muted)' }}>— {entry.detail}</span>}
              </div>
              <span className="activity-item__time" style={{ marginLeft: 'auto' }}>{formatDate(entry.created_at)}</span>
            </div>
          ))
        ) : (
          <EmptyHint>Sem eventos registrados.</EmptyHint>
        )}
      </div>
    </>
  );

  const renderInvestigations = (
    <div className="panel">
      <div className="panel__title">
        <span>Investigações ligadas à família ({investigations.length})</span>
        <Link to="/investigacoes/nova" style={{ fontSize: 11 }}>+ nova investigação</Link>
      </div>
      {investigations.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Investigação</th>
                <th>Status</th>
                <th>Pessoas</th>
                <th>Evidências</th>
                <th>Atualização</th>
              </tr>
            </thead>
            <tbody>
              {investigations.map((investigation) => (
                <tr key={investigation.id}>
                  <td>
                    <Link to={`/investigacoes/${investigation.id}`} style={{ color: 'var(--text-primary)' }}>
                      <strong>✦ {investigation.title}</strong>
                    </Link>
                  </td>
                  <td><StatusBadge value={investigation.status} /></td>
                  <td>{investigation.member_count}</td>
                  <td>{investigation.evidence_count}</td>
                  <td className="mono">{formatDate(investigation.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyHint>
          Nenhuma investigação registrada para esta família.
          Abra um caso em <Link to="/investigacoes/nova">Investigações</Link> vinculando-a aqui.
        </EmptyHint>
      )}
    </div>
  );

  const tabRenderers = {
    overview: renderOverview,
    members: renderMembers,
    hierarchy: renderHierarchy,
    products: renderProducts,
    prices_street: renderPriceTable('price_street', 'Preço de pista'),
    prices_partner: renderPriceTable('price_partner', 'Preço de parceria'),
    vehicles: renderVehicles,
    relations: renderRelations,
    location: renderLocation,
    investigations: renderInvestigations,
    observations: renderObservations,
  };

  return (
    <>
      <div className="page-header">
        <Link to="/familias" className="button button--ghost">← Voltar</Link>
        <div className="page-header__actions">
          {!isArchived && (
            <>
              <Link to={`/familias/${id}/editar`} className="button">Editar</Link>
              <button className="button button--danger" onClick={() => setArchiveOpen(true)}>Excluir</button>
            </>
          )}
          {isArchived && <button className="button button--primary" onClick={handleRestore}>Restaurar</button>}
        </div>
      </div>
      <PendingChangeNotice
        changes={familyChanges.filter((change) =>
          Number(change.params?.id) === Number(id) ||
          family.attachments.some((attachment) => attachment.id === Number(change.params?.attachmentId))
        )}
        label="Mudança nesta família"
      />

      {isArchived && (
        <div className="notification notification--warning">
          Este registro está <strong>arquivado</strong> e não aparece nas listagens. Restaure-o para editar.
        </div>
      )}

      <div className="tab-bar">
        {TABS.map(([key, label]) => (
          <button key={key} className={`tab-button${tab === key ? ' tab-button--active' : ''}`} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tabRenderers[tab]}

      <Lightbox
        photos={allPhotos}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />

      <ConfirmModal
        open={archiveOpen}
        title="Excluir família"
        message={
          <>
            <p>
              A família <strong>{family.name}</strong> será excluída definitivamente se não tiver registros
              relacionados. Caso tenha, será arquivada: sairá das listagens, vínculos ativos e relações
              vigentes serão encerrados e será possível restaurar pelo Arquivo.
            </p>
          </>
        }
        confirmLabel="Excluir"
        onConfirm={handleArchive}
        onCancel={() => setArchiveOpen(false)}
      />

      <ConfirmModal
        open={Boolean(productModal)}
        title={productModal?.id ? `Editar produto: ${productModal.name}` : 'Novo produto'}
        message={
          productModal && (
            <>
              <div className="form-field" style={{ marginBottom: 10 }}>
                <label>Nome *</label>
                <input
                  value={productModal.name}
                  onChange={(event) => setProductModal({ ...productModal, name: event.target.value })}
                  placeholder="Ex.: Munição premium"
                />
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label>Preço de pista (R$)</label>
                  <input
                    value={productModal.price_street}
                    onChange={(event) => setProductModal({ ...productModal, price_street: event.target.value })}
                    placeholder="Ex.: 50.000"
                  />
                </div>
                <div className="form-field">
                  <label>Preço de parceria (R$)</label>
                  <input
                    value={productModal.price_partner}
                    onChange={(event) => setProductModal({ ...productModal, price_partner: event.target.value })}
                    placeholder="Ex.: 35.000"
                  />
                </div>
                <div className="form-field">
                  <label>Categoria *</label>
                  <select
                    value={productModal.category_id}
                    onChange={(event) => setProductModal({ ...productModal, category_id: event.target.value })}
                    required
                  >
                    <option value="">Selecione uma categoria</option>
                    {productCategories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                  {productCategories.length === 0 && (
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                      Nenhuma categoria cadastrada. Cadastre em <Link to="/produtos">Produtos</Link>.
                    </p>
                  )}
                </div>
              </div>
              <div className="form-field" style={{ marginTop: 10 }}>
                <label>Descrição</label>
                <textarea
                  value={productModal.description}
                  onChange={(event) => setProductModal({ ...productModal, description: event.target.value })}
                  rows={3}
                />
              </div>
              <div className="form-field">
                <label>Foto do produto</label>
                <label className="upload-box">
                  {productPhoto ? <img src={URL.createObjectURL(productPhoto)} alt="Prévia" /> : null}
                  <div>{productPhoto ? 'Trocar foto' : 'Clique para enviar (JPG, PNG, WEBP)'}</div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => setProductPhoto(event.target.files?.[0] || null)}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </>
          )
        }
        confirmLabel={productModal?.id ? 'Salvar' : 'Cadastrar'}
        confirmTone="primary"
        onConfirm={handleSaveProduct}
        onCancel={() => { setProductModal(null); setProductPhoto(null); }}
      />

      <ConfirmModal
        open={Boolean(productDeleteTarget)}
        title="Excluir produto"
        message={
          <p>
            Excluir <strong>{productDeleteTarget?.name}</strong> do catálogo de{' '}
            <strong>{family.name}</strong>? Essa ação registra quem realizou a exclusão.
          </p>
        }
        confirmLabel="Excluir"
        onConfirm={handleDeleteProduct}
        onCancel={() => setProductDeleteTarget(null)}
      />

      <ConfirmModal
        open={Boolean(vehicleModal)}
        title={vehicleModal?.id ? `Editar carro: ${vehicleModal.plate}` : 'Novo carro'}
        message={
          vehicleModal && (
            <>
              <div className="form-grid">
                <div className="form-field">
                  <label>Placa *</label>
                  <input
                    className="mono"
                    value={vehicleModal.plate}
                    onChange={(event) => setVehicleModal({ ...vehicleModal, plate: event.target.value.toUpperCase() })}
                    placeholder="Ex.: ABC1D23"
                  />
                </div>
                <div className="form-field">
                  <label>Dono (membro da família)</label>
                  <select
                    value={vehicleModal.owner_member_id}
                    onChange={(event) => setVehicleModal({ ...vehicleModal, owner_member_id: event.target.value })}
                  >
                    <option value="">— Não identificado —</option>
                    {family.active_members.map((member) => (
                      <option key={member.member_id} value={member.member_id}>
                        {member.nickname}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-field" style={{ marginTop: 10 }}>
                <label>Foto do carro</label>
                <label className="upload-box">
                  {vehiclePhoto ? <img src={URL.createObjectURL(vehiclePhoto)} alt="Prévia" /> : null}
                  <div>{vehiclePhoto ? 'Trocar foto' : 'Clique para enviar (JPG, PNG, WEBP)'}</div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => setVehiclePhoto(event.target.files?.[0] || null)}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </>
          )
        }
        confirmLabel={vehicleModal?.id ? 'Salvar' : 'Cadastrar'}
        confirmTone="primary"
        onConfirm={handleSaveVehicle}
        onCancel={() => { setVehicleModal(null); setVehiclePhoto(null); }}
      />

      <ConfirmModal
        open={Boolean(vehicleDeleteTarget)}
        title="Excluir carro"
        message={
          <p>
            Excluir o carro de placa <strong className="mono">{vehicleDeleteTarget?.plate}</strong> de{' '}
            <strong>{family.name}</strong>? Essa ação registra quem realizou a exclusão.
          </p>
        }
        confirmLabel="Excluir"
        onConfirm={handleDeleteVehicle}
        onCancel={() => setVehicleDeleteTarget(null)}
      />
    </>
  );
}
