# Correção de dependências — dezembro de 2026

## Escopo e isolamento

Correção aprovada pelo responsável após a preparação do front encontrar 27 alertas preexistentes no `npm audit`, sendo cinco no conjunto de produção. Os números incluem propagação de dependências transitivas, não 27 falhas independentes.

Branch: `fix/dependency-security`, criada a partir da `main` em worktree isolada. A preparação de shadcn/Tailwind permanece preservada na branch `chore/frontend-foundation`, no checkout original, sem ser incluída nesta entrega.

Publicada e integrada à `main` pelo [PR #8](https://github.com/Joaog65/Investigativa/pull/8), com merge autorizado pelo responsável. A preparação do front foi retomada depois dessa integração.

Sem mudanças de schema, novos endpoints, migrações de dados existentes, React 19, Express 5, ORM, TypeScript ou SSR. Commit, push, PR e merge continuam sujeitos à autorização.

## Alterações

| Cadeia | Solução |
|---|---|
| `concurrently` → `shell-quote` | `concurrently` >=9.2.5, ainda na major 9; lock resolve `shell-quote` 1.12.0 |
| `multer` | Atualização para 2.5.0 |
| Express → `body-parser` | Override restrito ao Express para >=1.20.9, mantendo a major 1 |
| Express / `body-parser` → `qs` | Override restrito para >=6.17.1, mantendo a major 6 |
| Jest → `glob` | Overrides nos consumidores `@jest/reporters`, `jest-config` e `jest-runtime` para a major 14 corrigida |
| `test-exclude` → `glob` / `minimatch` | Overrides restritos para `glob` >=14.0.6 e `minimatch` >=11.0.12 |
| Vite / esbuild | Vite 6.4.6; plugin React 4.7.0 mantido por declarar compatibilidade |
| React Router | `react-router-dom` 7.18.7, mantendo o modo declarativo e React 18 |

O lockfile registra as versões exatas resolvidas. Não foi executado `npm audit fix --force`, não foram ocultados alertas e não foi feito downgrade de Jest.

### Motivo dos overrides

As faixas transitivas do Express e das ferramentas Jest ainda selecionavam versões afetadas. Os overrides atuam nesses consumidores, sem substituir indiscriminadamente todos os pacotes de mesmo nome.

`glob` e `minimatch` exigem mudança de major dentro da cadeia de testes. A compatibilidade é verificada pela descoberta das suítes, execução e geração de cobertura, não apenas pelo audit.

Ao atualizar os consumidores, verificar se já permitem versões corrigidas e remover overrides que se tornem desnecessários. Revalidar `npm ci`, testes, cobertura, build e auditorias após qualquer mudança.

### Compatibilidade do login

O teste de integração detectou que o login podia enviar o usuário ao dashboard em vez da rota protegida original: a navegação imperativa e o `<Navigate>` do usuário autenticado usavam destinos diferentes.

Os dois caminhos agora usam o mesmo destino. A lógica ficou em `src/hooks/useLogin.js`, separada de `LoginPage.jsx`, sem alterações visuais ou de contrato da API.

## Testes

- Suíte existente de produtos/categorias com PostgreSQL real.
- Sessão, cookie httpOnly, logout, cadastro/pesquisa com query string e parsing JSON/gzip.
- Payload gzip com bytes inválidos após o conteúdo: resposta de erro sem derrubar o processo. Preservado o contrato atual de erro genérico HTTP 500 para essa entrada inválida.
- Upload permitido, leitura do arquivo servido, rejeição de tipo e limite de 5 MB sem substituir o logo.
- Páginas/providers reais com React Router 7: proteção de rotas, retorno após login, credenciais inválidas, parâmetro de detalhe, query string, histórico, rota desconhecida e usuário já autenticado.
- Runtime real do Vite: transformação JSX/HMR, proxy para a API Express, sessão anônima, build e preview com rota profunda e bundle acessível.

Os testes React simulam apenas o transporte HTTP; os testes API/runtime usam a aplicação Express real. O helper do Vite roda em processo Node separado para não misturar o loader do bundler ao sandbox Jest.

Foi criado um cluster PostgreSQL temporário e exclusivo em `C:\Users\nadad\AppData\Local\Temp\opencode\investigativa-security-pg`, escutando somente em `127.0.0.1:55439`, com banco `investigativa_security_test`. Não foi acessado nem limpo o banco do projeto original.

## Validação e continuidade

- `npm audit` e `npm audit --omit=dev`: zero vulnerabilidades conhecidas na consulta desta entrega.
- `npm ci`: instalação reproduzível aprovada, sem alertas de vulnerabilidade.
- `npm run test:integration -- --coverage --coverageReporters=text-summary`: 15 testes aprovados em quatro suítes, sem testes ignorados, com o banco isolado configurado. A geração de cobertura também valida a cadeia de instrumentação dos overrides.
- `npm run build`: aprovado com Vite 6.4.6.
- `git diff --check`: aprovado.
- A cobertura é parcial e não representa cobertura completa do produto; esta entrega valida os fluxos de regressão descritos acima.
- Implementação concluída, disponibilizada para revisão manual e publicada após autorização do responsável; merge do PR #8 autorizado posteriormente e concluído.
- Branch disponibilizada para revisão manual em `http://127.0.0.1:5174`, com API na porta 3002 e banco temporário isolado. Credenciais de teste foram informadas ao responsável na conversa. Front e healthcheck da API pelo proxy responderam corretamente.
- O responsável determinou que disponibilizar a branch e informar como entrar passa a ser etapa obrigatória antes de solicitar commit/push/PR; fluxo registrado em `AGENTS.md`.
- Após merge autorizado desta correção, reconciliar as dependências e o setup de testes da preparação do front com a `main` atualizada e revalidar essa parte separadamente.
- Zero alertas no catálogo npm não é garantia de ausência de vulnerabilidades; repetir a auditoria em futuras atualizações.
