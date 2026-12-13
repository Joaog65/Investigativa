import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchProducts,
  fetchFamilies,
  fetchProductCategories,
  createProductCategory,
  deleteProductCategory,
} from '../services/api';
import { useToast } from '../context/ToastContext';
import PendingChangeBadge from '../components/PendingChangeBadge';
import { useModuleChanges, pendingFor } from '../hooks/useModuleChanges';

export default function ProductsPage() {
  const { notifyError, notifySuccess } = useToast();
  const [products, setProducts] = useState([]);
  const [families, setFamilies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ family: '', search: '' });
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [categoryName, setCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const { changes, error: changesError } = useModuleChanges('products');
  const newCategories = changes.filter((change) => change.operation === 'POST /products/categories');
  const newProducts = changes.filter((change) =>
    change.operation === 'POST /products/' && Number(change.payload.category_id) === selectedCategoryId
  );

  const loadCategories = () => {
    fetchProductCategories().then(setCategories).catch((err) => notifyError(err.message));
  };

  useEffect(() => {
    fetchFamilies({ status: 'all' }).then(setFamilies).catch(() => {});
    loadCategories();
  }, []);

  useEffect(() => {
    if (!selectedCategoryId) {
      setProducts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchProducts({ ...filters, category: selectedCategoryId })
      .then(setProducts)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [filters, selectedCategoryId]);

  const selectedCategory = categories.find((category) => category.id === selectedCategoryId) || null;

  const handleCreateCategory = async (event) => {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    setSavingCategory(true);
    try {
      await createProductCategory({ name });
      setCategoryName('');
      notifySuccess('Categoria cadastrada.');
      loadCategories();
    } catch (err) {
      notifyError(err.message);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    if (!window.confirm(`Excluir a categoria "${category.name}"?`)) return;
    try {
      await deleteProductCategory(category.id);
      notifySuccess('Categoria excluída.');
      if (selectedCategoryId === category.id) setSelectedCategoryId(null);
      loadCategories();
    } catch (err) {
      notifyError(err.message);
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Produtos</h1>
          <p>Selecione uma categoria para ver os produtos vinculados</p>
        </div>
        <div className="page-header__actions">
          <Link to="/familias" className="button" style={{ fontSize: 12.5 }}>
            Gerenciar no perfil de cada família
          </Link>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel__title">
          <span>Categorias</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{categories.length} cadastrada(s)</span>
        </div>
        {changesError && <div role="alert" className="notification notification--error">{changesError}</div>}
        <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <input
            placeholder="Nova categoria (ex.: Munições, Fuzis...)"
            value={categoryName}
            onChange={(event) => setCategoryName(event.target.value)}
            style={{ maxWidth: 360 }}
          />
          <button className="button button--primary" type="submit" disabled={savingCategory || !categoryName.trim()}>
            {savingCategory ? 'Salvando...' : 'Cadastrar categoria'}
          </button>
        </form>

        {categories.length === 0 && newCategories.length === 0 ? (
          <div className="empty-state" style={{ padding: '20px 10px' }}>
            <h3>Nenhuma categoria cadastrada</h3>
            <p>Cadastre uma categoria para começar a organizar os produtos.</p>
          </div>
        ) : (
          <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
            {newCategories.map((change) => (
              <div className="category-card" key={`proposal-${change.id}`}>
                <div className="category-card__name">{change.payload.name || 'Nova categoria'}</div>
                <PendingChangeBadge change={change} />
              </div>
            ))}
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                className={`category-card${selectedCategoryId === category.id ? ' category-card--active' : ''}`}
                onClick={() => setSelectedCategoryId(category.id)}
              >
                <div className="category-card__name">{category.name}</div>
                {pendingFor(changes.filter((change) => change.operation.includes('/categories/')), category.id).map((change) =>
                  <PendingChangeBadge change={change} key={change.id} />
                )}
                <div className="category-card__count">{category.product_count} produto(s)</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedCategory && (
        <>
          <div className="filter-bar">
            <button className="button button--ghost" onClick={() => setSelectedCategoryId(null)}>
              ? Voltar para categorias
            </button>
            <input
              placeholder={`Buscar em ${selectedCategory.name}...`}
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
            />
            <select value={filters.family} onChange={(event) => setFilters({ ...filters, family: event.target.value })}>
              <option value="">Família: todas</option>
              {families.map((family) => (
                <option key={family.id} value={family.id}>{family.name}</option>
              ))}
            </select>
            <button className="button button--danger button--sm" onClick={() => handleDeleteCategory(selectedCategory)}>
              Excluir categoria
            </button>
          </div>

          {error && <div className="notification notification--error">{error}</div>}
          {loading ? (
            <div className="loading"><div><div className="spinner" style={{ margin: '0 auto 10px' }} />Carregando...</div></div>
          ) : products.length === 0 && newProducts.length === 0 ? (
            <div className="panel">
              <div className="empty-state">
                <h3>Nenhum produto nesta categoria</h3>
                <p>Os produtos são cadastrados dentro da página de cada família, na aba "Produtos".</p>
                <Link to="/familias" className="button button--primary">Ir para famílias</Link>
              </div>
            </div>
          ) : (
            <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
              {newProducts.map((change) => (
                <div className="product-card" key={`proposal-${change.id}`}>
                  <div className="product-card__body">
                    <strong>{change.payload.name || 'Novo produto'}</strong>
                    <PendingChangeBadge change={change} />
                    {change.payload.price_street ? <span>Preço de pista: R$ {change.payload.price_street}</span> : null}
                  </div>
                </div>
              ))}
              {products.map((product) => (
                <div className="product-card" key={product.id}>
                  <div
                    className="product-card__photo"
                    onClick={() => product.photo_path && window.open(product.photo_path, '_blank')}
                  >
                    {product.photo_path ? <img src={product.photo_path} alt={product.name} /> : '?'}
                  </div>
                  <div className="product-card__body">
                    <div className="product-card__name">{product.name}</div>
                    {pendingFor(changes.filter((change) => !change.operation.includes('/categories/')), product.id).map((change) =>
                      <PendingChangeBadge change={change} key={change.id} />
                    )}
                    {product.price_street && <div className="product-card__price">Pista: R$ {product.price_street}</div>}
                    {product.price_partner && (
                      <div className="product-card__price" style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                        Parceria: R$ {product.price_partner}
                      </div>
                    )}
                    <Link
                      to={`/familias/${product.family_id}`}
                      className="product-card__meta"
                      style={{ color: 'var(--accent-hover)' }}
                    >
                      ↗ {product.family_name}
                    </Link>
                    {product.category && <div className="product-card__meta">{product.category}</div>}
                    {product.description && <div className="product-card__desc">{product.description}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
