# Investigativa

Plataforma web de investigação e gestão de informações para servidores de GTA RP — banco de dados de famílias, membros, hierarquias, alianças e rivalidades.

Documentação do produto: [`PRD.md`](PRD.md)

## Stack

- **Front-end:** React 18 + Vite 6 + React Router 7 (modo declarativo); shadcn/ui + Tailwind CSS 4 para novos componentes, preservando o CSS legado
- **Back-end:** Node.js + Express
- **Banco:** PostgreSQL (driver `pg`)
- **Uploads:** Multer (JPG/PNG/WEBP, até 5 MB)
- **Autenticação:** bcrypt + JWT em cookie httpOnly

## Requisitos

- **Node.js 22+** (veja `.nvmrc`; `engines` no `package.json`)
- npm 10+
- PostgreSQL com um banco de dados criado para a aplicação

## Docker Compose (produção)

O Compose inicia a aplicação em `http://localhost:3001` e um PostgreSQL 17 acessível apenas pela rede interna. Antes da primeira execução, crie os volumes externos e configure as credenciais:

```bash
docker volume create investigativa_postgres_data
docker volume create investigativa_uploads
cp .env.example .env
```

No `.env`, defina `POSTGRES_PASSWORD` com uma senha forte alfanumérica e `SESSION_SECRET` com um valor longo e aleatório. A senha do PostgreSQL é usada na URL de conexão da aplicação; caracteres reservados de URL exigiriam codificação. A variável `DATABASE_URL` do `.env` é usada somente na execução local, pois o Compose configura a conexão com o serviço `db`.

```bash
docker compose up -d --build
docker compose ps
```

Os volumes têm nomes fixos e são externos ao projeto Compose. Por isso, `docker compose down`, inclusive com `-v`, não os remove. Reutilize os mesmos volumes ao atualizar ou recriar os contêineres. **Não execute `docker volume rm` nesses volumes.** O volume preserva os dados entre implantações, mas não substitui backups periódicos e verificados.

## Como rodar (desenvolvimento)

```bash
npm install
npm run dev
```

No PowerShell do Windows, use `npm.cmd install` e `npm.cmd run dev` se a execução de `npm.ps1` estiver bloqueada.

Antes de iniciar, copie `.env.example` para `.env` e configure `DATABASE_URL`. Para criar o banco local com o usuário `postgres`:

```sql
CREATE DATABASE investigativa;
```

O servidor cria as tabelas e o usuário inicial na primeira execução. Um banco SQLite anterior, caso exista, não é importado automaticamente.

- Front-end: http://localhost:5173
- API: http://localhost:3001/api

**Primeiro acesso:** usuário `admin` · senha `investigativa` (troque em Configurações → Usuários).

## Variáveis de ambiente

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3001` | Porta da API |
| `SESSION_SECRET` | valor de dev | Segredo de assinatura da sessão (obrigatório em produção) |
| `DATABASE_URL` | obrigatória | URL de conexão do PostgreSQL |
| `NODE_ENV` | — | `production` ativa o modo estático (serving do `dist/`) |

## Estrutura

```
server/
  db.js               # conexão, schema/migrações e carga inicial
  auth.js             # login, sessões e gestão de usuários
  helpers.js          # uploads, sanitização e erros
  routes/
    families.js       # famílias (+ logos, arquivamento)
    members.js        # membros, fotos e vínculos (histórico)
    roles.js          # cargos e reordenação da hierarquia
    relations.js      # alianças/rivalidades e evidências
    misc.js           # busca global, dashboard, auditoria, arquivo
src/
  components/         # Sidebar, Topbar, modais, badges
  context/            # autenticação e toasts
  pages/              # uma página por módulo
  services/api.js     # cliente HTTP
```

## Componentes e estilos do front

- `components.json` configura shadcn/ui para JavaScript, base Radix e componentes em `src/components/ui/`.
- Alias `@/` aponta para `src/` no Vite, editor e testes.
- Novos utilitários Tailwind usam prefixo `tw:` (ex.: `tw:flex tw:gap-4`). A detecção de classes é restrita a `src/`.
- `src/index.css` importa somente tema/utilitários do Tailwind, **sem Preflight**. O CSS original está preservado na camada `legacy`.
- A ordem das camadas é `theme`, `base`, `legacy`, `components`, `utilities`. Isso permite usar novos utilitários sem colisão de nomes ou resets globais.
- Tokens semânticos, como `tw:bg-primary`, referenciam as variáveis existentes. Não sobrescreva `--accent`/`--radius-sm` com valores padrão do shadcn.
- O `Button` inicial tem reset restrito a `[data-slot="button"]`, sem substituir botões legados. Ele mantém `forwardRef` para React 18 e importa apenas o pacote Radix utilizado.
- O tema começa escuro; o controle no canto superior (inclusive no login) alterna para claro e grava `investigativa-theme` no armazenamento local. O script no `<head>` aplica a preferência antes do CSS/React; caso o armazenamento esteja indisponível, o tema escuro volta em um novo acesso.
- Solicitações de alteração: usuários comuns propõem alterações nos módulos de dados; itens novos aparecem provisoriamente no módulo com **Pendente de confirmação** e alterações em registros existentes são sinalizadas no local, sem acesso à fila. Administradores aprovam ou recusam em `/solicitacoes`, com campos legíveis e prévia dos arquivos. Dados só são gravados após aprovação; o perfil próprio continua editável sem fila.
- A API guarda propostas em `change_requests` (migração idempotente na inicialização), registra autoria/decisão, detecta alterações do registro antes da revisão e mantém arquivos pendentes fora de `/uploads`. Em testes/revisão use um banco isolado e defina `UPLOAD_DIR` para uma pasta separada; não migre bancos compartilhados sem autorização.
- Paletas clara e escura compartilham variáveis semânticas entre CSS legado, shadcn/Tailwind e mapa SVG. `lucide-react` é a biblioteca principal para os ícones da navegação e controles novos.
- Para novos componentes, consultar o registry oficial com `npx shadcn@latest add @shadcn/<componente> --dry-run`, revisar dependências e alterações antes de aplicar. Não executar inicialização que substitua o CSS global.
- Separar lógica e apresentação dos novos fluxos; componentes puramente visuais, como `Button`, não precisam de hook próprio.

## Testes de integração e dependências

```bash
npm ci
npm run test:integration:frontend
npm run build
npm audit
npm audit --omit=dev
```

O front usa Jest, Testing Library, jsdom e transformação JSX por Babel, sem migrar para TypeScript. Os testes exercitam páginas, providers e rotas existentes, simulando somente a fronteira HTTP. Também integram o `Button` ao formulário, modal legado e React Router, além de compilar o CSS pelo Vite em processo Node separado, sem gravar artefatos.

Para executar os testes de API:

```bash
npm run test:integration:api
```

Antes, configure `TEST_DATABASE_URL` ou `DATABASE_URL_TEST` com um PostgreSQL **exclusivo e descartável de testes**. A suíte de produtos limpa tabelas com `TRUNCATE`; nunca use banco de desenvolvimento ou produção. Os uploads dos testes são gravados em `server/uploads/` no diretório de execução: use um checkout/worktree isolado, sem arquivos reais.

`npm run test:integration` (ou `npm test`) seleciona API e front. Suítes condicionadas ao banco ficam ignoradas se a URL não existir; isso não conta como validação aprovada.

O teste de runtime inicia API, Vite e preview em portas locais livres, verifica o proxy e as rotas profundas e encerra os servidores. A compilação temporária usa diretório próprio em `node_modules/.cache/`, removido ao final.

Motivos e manutenção dos overrides de segurança: [`docs/dependency-security.md`](docs/dependency-security.md).

Planos e andamento por parte: [`docs/implementation-plans.md`](docs/implementation-plans.md). Skills locais e uso sob demanda: [`docs/recommended-skills.md`](docs/recommended-skills.md).

## Backup

Faça backup do PostgreSQL com `pg_dump` e também do volume `investigativa_uploads`. Teste periodicamente a restauração dos dois conjuntos de dados. Para uma instalação local sem Docker, salve o banco PostgreSQL e a pasta `server/uploads/`.

## Roadmap

Fase 2 (produtos, investigações, mapa gráfico de relações) e fase 3 (relatórios, permissões granulares) estão definidos no PRD.
