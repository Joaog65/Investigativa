# Investigativa

Plataforma web de investigação e gestão de informações para servidores de GTA RP — banco de dados de famílias, membros, hierarquias, alianças e rivalidades.

Documentação do produto: [`PRD.md`](PRD.md)

## Stack

- **Front-end:** React 18 + Vite + React Router
- **Back-end:** Node.js + Express
- **Banco:** PostgreSQL (driver `pg`)
- **Uploads:** Multer (JPG/PNG/WEBP, até 5 MB)
- **Autenticação:** bcrypt + JWT em cookie httpOnly

## Requisitos

- **Node.js 22+** (veja `.nvmrc`; `engines` no `package.json`)
- npm 10+
- PostgreSQL com um banco de dados criado para a aplicação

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

## Backup

O banco é um único arquivo (`server/data/investigativa.db`) + a pasta `server/uploads/`. Copie ambos para fazer backup.

## Roadmap

Fase 2 (produtos, investigações, mapa gráfico de relações) e fase 3 (relatórios, permissões granulares) estão definidos no PRD.
