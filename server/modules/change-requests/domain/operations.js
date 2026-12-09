// Apenas rotas montadas pela aplicação podem ser solicitadas; nunca executar
// uma rota, SQL ou nome de tabela escolhido livremente pelo cliente.
export const DATA_ROUTES = {
  '/families': 'families',
  '/members': 'members',
  '/roles': 'roles',
  '/relations': 'relations',
  '/products': 'family_products',
  '/vehicles': 'family_vehicles',
  '/investigations': 'investigations',
};

export const TARGET_TABLES = new Set([
  'families', 'members', 'roles', 'relations', 'family_products',
  'product_categories', 'family_vehicles', 'investigations',
  'family_memberships', 'attachments', 'investigation_members', 'investigation_notes',
]);

export function targetFor(prefix, route, params) {
  let table = DATA_ROUTES[prefix];
  let id = params.id;
  if (prefix === '/products' && route.startsWith('/categories/')) {
    table = 'product_categories';
  } else if (params.membershipId) {
    table = 'family_memberships'; id = params.membershipId;
  } else if (params.attachmentId) {
    table = 'attachments'; id = params.attachmentId;
  } else if (params.noteId) {
    table = 'investigation_notes'; id = params.noteId;
  } else if (params.linkId) {
    table = 'investigation_members'; id = params.linkId;
  }
  return id ? { table, id: Number(id) } : { table: null, id: null };
}
