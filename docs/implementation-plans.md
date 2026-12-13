# Planos de implementação — issues #2 a #6

## Status e autorização

Levantamento realizado em 08/12/2026 no repositório `Joaog65/Investigativa`.

**Etapa documental:** integrada à `main` pelo PR #7 após autorização de commit, push, PR e merge.

**Preparação do front:** retomada na branch `chore/frontend-foundation`, atualizada com a `main` após o merge autorizado do PR #8. Inclui shadcn/Tailwind, testes de integração e skills locais de React/shadcn. Tema inicial escuro foi aprovado para a implementação posterior.

**Correção de dependências:** integrada à `main` pelo PR #8, com merge autorizado pelo responsável. Vite 6, React Router 7 e overrides de segurança são preservados nesta preparação. Escopo e validações em [`dependency-security.md`](dependency-security.md).

**Escopo da parte atual:** concluir a preparação de UI e disponibilizar a branch para validação manual antes de solicitar commit/push/PR. A alternância de tema e demais funcionalidades serão entregues em suas próprias partes; não instalar skills de back-end nesta etapa.

Os planos abaixo são propostas. Cada feature exige aprovação explícita e resolução das decisões bloqueantes. Nenhuma decisão pendente deve ser tratada como aprovada.

## Divisão em partes e acompanhamento

Cada parte terá branch própria, testes aplicáveis e confirmação do usuário antes de commit/push/PR. Merge também exige autorização. Não encerrar uma issue ao entregar apenas uma de suas partes.

| Parte | Escopo | Estado |
|---|---|---|
| 1 | shadcn/Tailwind, testes de integração do front e skills locais | Revalidada em `chore/frontend-foundation`; disponibilizada para teste manual e aguardando confirmação antes de commit/push/PR |
| 2 — #2 | Contexto/hook de tema, persistência e aplicação inicial | Planejada |
| 3 — #2 | Botão e adequação visual de ambos os temas | Planejada |
| 4 — #3 | Persistência, validação e endpoints de cor | Planejada |
| 5 — #3 | Seletor, mapa/legenda e separação lógica/apresentação | Planejada |
| 6 — #4 | Logos nas bolhas e fallback | Planejada |
| 7 — #5 | Identificação do cargo de liderança e dados existentes | Bloqueada pelas decisões de negócio |
| 8 — #5 | Sincronização nos fluxos de vínculos | Depende da parte 7 |
| 9 — #5 | Catálogo/preços | Bloqueada pelo esclarecimento do requisito |
| 10 — #6 | Modelo de solicitações, autorização e contratos | Bloqueada pela definição de abrangência |
| 11 — #6 | Aprovação/rejeição, auditoria, transações e conflitos | Depende da parte 10 |
| 12 — #6 | Integração de solicitações por domínio, em entregas separadas | Detalhar após fechar os domínios abrangidos |
| 13 — #6 | Envio, acompanhamento e revisão administrativa no front | Depende dos contratos aprovados |

### Parte 1 — preparação do front

- Configuração JavaScript/Radix em `components.json`; alias `@/` no Vite, editor e Jest.
- Tailwind 4 via plugin Vite, com prefixo `tw:`, sem Preflight e com detecção de classes restrita a `src/`.
- Regras CSS originais preservadas integralmente dentro da camada `legacy`. Tokens semânticos referenciam a paleta existente; nenhum tema claro foi implementado.
- `Button` do registry oficial como componente inicial de infraestrutura, sem migração de telas. Adaptações: `forwardRef` para React 18, import direto de Slot, cores semânticas sem overrides `dark:` e reset restrito ao componente.
- Jest separado em projetos `frontend` e `api`, com comandos independentes, preservando as suítes e o setup de React Router 7 incorporados pelo PR #8.
- Skills React e shadcn instaladas localmente, sem skills de back-end.
- Revalidação após o PR #8: 11 testes de integração do front aprovados em três suítes, `npm ci` e build aprovados, ambas as auditorias com zero alertas. O CSS original permaneceu integralmente preservado; a comparação dos estilos computados de dez elementos no login também não apresentou diferenças.
- Apenas os testes do front foram executados nesta preparação; as suítes de API com banco real já haviam sido validadas pelo PR #8. Não foram executadas limpezas de banco durante a revisão manual.
- Uma primeira tentativa de compilar Vite/Tailwind dentro do sandbox Jest falhou em `module.registerHooks()`. Corrigida executando o build do teste em processo Node separado e revalidada com sucesso.
- Bloqueio anterior de 27 alertas preexistentes corrigido pelo PR #8. Reexecutar auditorias e testes nesta combinação de dependências, sem remover overrides nem voltar às versões anteriores.
- Na primeira reconciliação, o npm reaproveitou cópias antigas de `glob`/`minimatch` no `node_modules` local. O lock foi re-resolvido para os overrides e a instalação refeita com `npm ci`; a árvore atual passou em ambas as auditorias com zero alertas.
- Revisão manual em `http://127.0.0.1:5175`, API na porta 3003, banco `investigativa_foundation_review` e uploads em diretório temporário separado. Front, proxy e login verificados. Credenciais de teste informadas ao responsável na conversa; ambiente somente local, com servidores iniciados por até uma hora.
- Não há mudança visual intencional ou alternância de tema nesta parte. Conferir login, navegação e telas existentes; o botão de tema pertence às próximas partes da issue #2.

## Diagnóstico inicial (antes da parte 1)

- Monorepo com React 18/Vite/React Router em `src/`, Express 4 em `server/` e um `package.json` na raiz.
- JavaScript/JSX, Node.js 22+, PostgreSQL (`pg`), JWT em cookie httpOnly, uploads com Multer.
- CSS próprio com tokens em `src/index.css`; sem configuração de shadcn/ui ou Tailwind.
- Mapa SVG com `d3-force`; lógica de simulação e apresentação na mesma página.
- Rotas da API concentram HTTP, SQL e regras de negócio. Aplicar Clean Architecture gradualmente nos fluxos aprovados.
- Upload de logos já existe e `GET /api/graph` retorna `logo_path`; o mapa mostra somente iniciais.
- Catálogo em `ProductsPage.jsx` já apresenta preços de pista e parceria.
- Liderança é manual; não existe marcador explícito para cargo “01”.
- Há uma suíte Jest/Supertest de integração de produtos/categorias. Sem URL de banco de testes, ela é ignorada; sua preparação executa `TRUNCATE`.
- Não foi encontrada configuração de CI em `.github/`.
- README/PRD ainda descrevem alguns módulos existentes como futuros. Correções amplas desses documentos não fazem parte desta etapa.

## Regras comuns às entregas

- Uma branch por feature, a partir da `main` atualizada; PR direcionado à `main` somente após testes aplicáveis e confirmação do usuário.
- Preservar JavaScript, contratos existentes, dados e visual; não reorganizar o monorepo nem reescrever módulos não relacionados.
- Separar lógica em hooks e apresentação nos componentes alterados.
- No back-end, separar domínio, aplicação, infraestrutura e apresentação conforme `AGENTS.md`.
- Testes exclusivamente de integração; banco e uploads exclusivos de teste. Build e verificações visuais complementam a validação.
- Introdução de shadcn/Tailwind ou ambiente de integração do front deve constar expressamente no escopo aprovado. Evitar resets e conflitos com CSS legado.
- Atualizar documentação de requisitos e execução conforme cada escopo implementado.
- Arquivos novos citados são propostas, não arquivos já existentes.

## Ordem sugerida

1. Diretrizes e planos documentais.
2. Aprovação de skills e preparação mínima de UI/testes, com escopo próprio ou explicitamente incluída na primeira feature.
3. #2: tema e tokens.
4. #3: cores e componente de nó.
5. #4: logos, reutilizando o componente de nó.
6. #5: liderança, após esclarecer cargo “01” e preços.
7. #6: solicitações, após fechar abrangência e permissões.

Não empilhar alterações não aprovadas. Features dependentes devem considerar o merge das anteriores.

## Issue #2 — Tema claro/escuro

- Issue: https://github.com/Joaog65/Investigativa/issues/2
- Branch proposta: `feat/2-theme-toggle`
- Objetivo: alternar temas sem perder a aparência atual.

### Arquivos e dependências

- `src/index.css`, `src/main.jsx`, `src/components/Topbar.jsx`.
- Novos `src/context/ThemeContext.jsx`, `src/hooks/useTheme.js` e `src/components/ThemeToggle.jsx`.
- Componentes com cores fixas, especialmente `src/pages/RelationMapPage.jsx`.
- Configuração shadcn/Tailwind e testes do front apenas se explicitamente aprovados.

### Implementação e regras

- Manter os tokens atuais como paleta escura e acrescentar paleta clara.
- Aplicar preferência antes da renderização para evitar flash do tema incorreto.
- Persistir preferência localmente, com comportamento seguro se armazenamento estiver indisponível.
- Disponibilizar botão acessível no topo e usar tokens compartilhados com shadcn.
- Não acrescentar sincronização de preferência entre dispositivos neste escopo.

### Banco e endpoints

Nenhuma alteração proposta.

### Testes de integração e critérios de aceitação

- Botão alterna o tema e informa seu estado de forma acessível.
- Preferência permanece após recarregar.
- Primeiro acesso e armazenamento indisponível possuem fallback previsível.
- Contexto, controle e atributo de tema funcionam integrados.
- CSS legado, componentes novos e mapa permanecem legíveis nos dois temas; validar contraste e responsividade.

### Riscos e decisão pendente

- Riscos: cores fixas, contraste, flash inicial e resets do Tailwind.
- Tema inicial aprovado pelo responsável: escuro, preservando o comportamento atual; preferência posterior será persistida. Não foi aprovada opção adicional de acompanhar o sistema.
- Implementação da issue #2 em `feat/2-theme-toggle`: atributo `data-theme` inicializado no `<head>`, preferência local (`investigativa-theme`), controle no login e topo autenticado, ícones lucide-react, mapa SVG com tokens e exceções de contraste no tema claro. Sem migração, endpoints ou sincronização entre dispositivos.

## Issue #3 — Cores das famílias

- Issue: https://github.com/Joaog65/Investigativa/issues/3
- Branch proposta: `feat/3-family-colors`
- Objetivo: cadastrar cor por família e representá-la no mapa.

### Arquivos e dependências

- `server/db.js`, `server/routes/families.js`, `server/routes/misc.js`.
- Separação do fluxo alterado em `server/modules/families/`.
- `src/pages/FamilyFormPage.jsx` e novo hook `src/hooks/useFamilyForm.js`.
- `src/pages/RelationMapPage.jsx`, novo `src/hooks/useRelationMap.js` e componente compartilhado de nó.
- Preferencialmente após o merge de #2.

### Banco e endpoints

- Adicionar `families.color`, opcional, com formato hexadecimal `#RRGGBB` validado na API e restrição compatível no banco.
- Migração idempotente, preservando registros sem cor e usando fallback visual.
- Estender `POST /api/families` e `PUT /api/families/:id`.
- Retornar cor em consultas de famílias e `GET /api/graph`.

### Regras propostas

- Aplicar cor na borda da bolha e na legenda.
- Cor da família não substitui as cores semânticas das conexões.
- Permitir remover a escolha e voltar ao fallback.
- Não comunicar status somente por cor.

### Testes de integração e critérios de aceitação

- Criar, editar, consultar e remover cor; rejeitar valores inválidos.
- Família preexistente sem cor continua funcionando.
- Grafo retorna a cor cadastrada e o nó/legenda a representam.
- Arquivamento mantém o filtro existente do grafo.
- Validar contraste e coexistência com cores das relações.

### Riscos

Contraste, confusão com o tipo da relação e incompatibilidade visual com o tema claro. A aplicação na borda/legenda é proposta a confirmar na aprovação da feature.

## Issue #4 — Logos no mapa

- Issue: https://github.com/Joaog65/Investigativa/issues/4
- Branch proposta: `feat/4-family-map-logos`
- Objetivo: mostrar os logos já cadastrados dentro das bolhas, sem duplicar o upload existente.

### Arquivos e dependências

- `src/pages/RelationMapPage.jsx`, hook do mapa e componente de nó compartilhado.
- Testes do contrato de `GET /api/graph` e integração do front.
- Preferencialmente após #3 para reutilizar o nó com borda colorida.

### Banco e endpoints

Nenhuma alteração necessária: `logo_path`, upload e retorno pelo grafo já existem.

### Implementação e regras

- Usar imagem SVG com recorte circular e identificadores únicos.
- Manter iniciais se logo estiver ausente ou falhar no carregamento.
- Preservar nome, borda, conexões e destaque por interação.
- Separar carregamento/simulação da apresentação, reutilizando o trabalho anterior.

### Testes de integração e critérios de aceitação

- Upload existente com arquivo de teste → consulta do grafo → logo exibido.
- Família sem logo ou imagem indisponível mostra iniciais.
- Logo e cor coexistem sem ocultar identificação ou relações.
- Uploads de teste usam diretório exclusivo e não removem arquivos reais.

### Riscos

Imagens quebradas, colisão de IDs de recorte SVG e regressão na simulação do mapa.

## Issue #5 — Liderança automática e preços

- Issue: https://github.com/Joaog65/Investigativa/issues/5
- Branch proposta: `feat/5-automatic-leadership`
- Objetivo: reconhecer liderança pelo cargo “01”; esclarecer a solicitação sobre preços.
- A issue reúne dois assuntos; manter critérios de aceitação distintos. Separar em outra issue/branch exige autorização.

### Arquivos e dependências

- `server/routes/members.js`, `server/routes/families.js`, `server/routes/roles.js` e eventualmente `server/db.js`.
- Casos de uso de liderança/vínculos e repositórios nos módulos envolvidos.
- Formulários e detalhes de famílias, membros e cargos, com hooks separados nos fluxos alterados.
- `src/pages/ProductsPage.jsx` somente se houver mudança de catálogo confirmada.

### Proposta técnica de liderança

- Identificar cargo de liderança por marcador explícito, não pelo nome nem pelo nível ordenável.
- Se aprovado, adicionar marcador no cadastro de cargos e definir como selecionar o cargo correspondente.
- Sincronizar `leader_member_id` na mesma transação da alteração de vínculo.
- Cobrir vínculo inicial, promoção, mudança de cargo, encerramento e arquivamento de membro/família.
- Analisar conflitos de dados existentes antes de qualquer preenchimento retroativo.

### Banco e endpoints

- Eventual marcador de cargo e tratamento de dados legados dependem das decisões abaixo.
- Reutilizar criação/edição de membros e vínculos; estender gestão de cargos se o marcador for aprovado.
- Não alterar endpoints nem tipos monetários apenas por esta proposta.

### Decisões bloqueantes

1. “01” significa nome literal, primeiro nível ou cargo configurável?
2. Pode haver mais de um “01” por família? Como resolver conflitos existentes?
3. Liderança manual será removida ou mantida como exceção? Qual regra terá precedência?
4. Vice-liderança continua manual?
5. O que falta nos preços, já que pista e parceria aparecem no catálogo?

Recomendação: cargo configurável, um líder ativo por família e vice manual. A regra para coexistência com liderança manual ainda precisa de aprovação.

### Preços

`family_products` já possui `price_street` e `price_partner` como texto, e `ProductsPage.jsx` exibe ambos.

Antes de alterar, confirmar se o pedido envolve apresentação, edição ou outro preço. Não converter para tipo numérico, criar novos campos ou considerar o requisito concluído sem essa confirmação.

### Testes de integração e critérios de aceitação

- Cargo de liderança define o líder na criação e na promoção.
- Mudança de cargo, saída e arquivamento não deixam líder inválido.
- Reordenar cargos não muda sua função de liderança.
- Tentativas concorrentes de definir líderes respeitam a política aprovada.
- API e páginas apresentam a mesma liderança.
- Migração, se necessária, preserva histórico e trata conflitos explicitamente.
- Testes do catálogo serão definidos após esclarecer o pedido de preços.

### Riscos

Interpretar “01” incorretamente, sobrescrever liderança manual, dados históricos conflitantes e inconsistência entre vínculo e família.

## Issue #6 — Solicitações de alteração

- Issue: https://github.com/Joaog65/Investigativa/issues/6
- Branch proposta: `feat/6-change-approval`
- Objetivo: administradores alteram dados diretamente; demais usuários enviam propostas que só produzem efeito após aprovação.
- Escopo aprovado: todos os módulos de dados e suas operações auxiliares; perfis próprios, avatar e senha continuam imediatos. Gestão de usuários permanece exclusiva do administrador. A exclusão da família é definitiva apenas sem registros relacionados; caso contrário, arquivamento. Solicitações são visíveis ao autor e aos administradores; não foi pedido cancelamento pelo autor.
- Implementação: reutilizar os handlers das rotas registradas por meio de uma composição interna controlada pela API, com transação na decisão, verificação de snapshot do alvo e arquivos temporários privados. Revisar cada caminho de escrita em testes, inclusive entradas multipart e concorrência. A abordagem não aceita nomes de tabelas, SQL ou rotas arbitrárias enviados pelo cliente.

### Arquivos e dependências

- `server/auth.js`, `server/app.js`, `server/db.js` e rotas de escrita dos domínios abrangidos.
- Novo `server/modules/change-requests/`, com domínio, aplicação, infraestrutura e apresentação.
- Casos de uso de cada domínio envolvido; aprovação reutiliza as mesmas regras da escrita administrativa.
- `src/services/api.js`, formulários e hooks envolvidos.
- Novas páginas e hooks para solicitações e revisão administrativa.
- `src/App.jsx`, `src/components/Sidebar.jsx` e regras de permissões no `PRD.md`.
- Preferencialmente após estabilizar #3 a #5.

### Banco proposto

- Tabela `change_requests` com entidade, operação permitida, payload JSONB, estado/versão original, solicitante, revisor, datas, status e justificativa.
- Índices por status, solicitante e entidade.
- Dados de arquivos pendentes separados dos arquivos efetivos, se uploads estiverem no escopo.
- Definir status e política de retenção conforme cancelamento, conflitos e abrangência aprovados.
- Migração preserva dados e não cria propostas retroativas.

### Endpoints propostos

- `POST /api/change-requests`
- `GET /api/change-requests`
- `GET /api/change-requests/:id`
- `POST /api/change-requests/:id/approve`
- `POST /api/change-requests/:id/reject`

As rotas atuais de escrita continuam disponíveis para administradores; usuários comuns recebem bloqueio na API e usam o fluxo de solicitação.

### Regras propostas

- Criar solicitação não altera o dado original.
- Aprovação é exclusiva de administrador e revalida regras e permissões atuais.
- Payload tem entidade, operação e campos explicitamente permitidos. Nunca executar SQL, caminhos ou rotas arbitrários vindos do JSON.
- Aprovação, alteração efetiva e auditoria são atômicas.
- Solicitação decidida não pode ser aplicada novamente, inclusive em concorrência.
- Detectar mudança no registro desde a proposta e impedir sobrescrita silenciosa.
- Registrar solicitante e administrador; rejeição preserva o registro original.
- Arquivos pendentes não substituem nem removem arquivos atuais antes da aprovação.
- Fechar todos os caminhos de escrita do escopo, incluindo uploads e operações auxiliares, para evitar contorno da aprovação.

### Decisões do escopo

1. Abrange todos os módulos de dados, incluindo categorias, veículos, notas, anexos, arquivamento, restauração e encerramento de vínculos/relações.
2. A gestão de usuários continua restrita ao administrador; perfil próprio, avatar e senha continuam diretos para o titular.
3. Usuário comum vê suas pendências ou recusas no local da alteração, sem acesso à fila; administradores veem a fila completa com campos legíveis e arquivos para revisão. Cancelamento pelo autor não foi incluído.
4. Upload pendente fica fora do diretório público, e o arquivo é descartado após aprovação ou recusa. Conflito com alteração posterior retorna 409 e mantém a proposta pendente para recusa/reenvio.
5. Ao criar um registro novo com foto, o usuário solicita primeiro o cadastro e depois, com o ID aprovado, o arquivo em outra solicitação; o formulário impede perder arquivo selecionado silenciosamente.

### Testes de integração e critérios de aceitação

- Matriz anônimo/usuário/admin para consultas, envio, escrita direta e decisões.
- Chamada direta à API não contorna a aprovação.
- Solicitação não altera o original; aprovação aplica e rejeição não aplica.
- Conflito e decisão concorrente/duplicada não causam perda ou aplicação repetida.
- Falha em validação, persistência ou auditoria reverte a operação.
- Visibilidade e autoria seguem as regras aprovadas.
- Upload pendente não muda arquivo atual; rejeição e falha respeitam retenção aprovada.
- Testar os fluxos integrados em cada domínio abrangido, não apenas a tabela de solicitações.

### Riscos

Maior impacto entre as issues: superfícies de escrita esquecidas, autorização incompleta, concorrência, payload sensível, arquivos órfãos e submissões de criação com referências ainda inexistentes. Não iniciar sem fechar o escopo e a política de aprovação.
