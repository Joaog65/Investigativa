# Skills recomendadas

## Status

Sugestões pesquisadas em 08/12/2026. **Nenhuma instalação foi autorizada ou executada nesta etapa documental.**

Antes de instalar, revisar o conteúdo atual, os comandos executáveis e a compatibilidade. Escolher explicitamente o destino e o escopo da instalação; não instalar globalmente nem aceitar alterações automaticamente sem autorização.

Skills não substituem `AGENTS.md`, não autorizam mudanças e não exigem adotar todas as tecnologias dos exemplos.

## Seleção inicial

As contagens abaixo são aproximadas, conforme catálogo skills.sh e repositórios consultados; não são garantia de segurança ou adequação.

| Skill / origem | Aplicação | Instalações | Estrelas do repositório |
|---|---|---|---|
| [vercel-react-best-practices — Vercel](https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices) | Efeitos, carregamento, renderização e desempenho React | 971 mil | 35,6 mil |
| [shadcn — shadcn/ui](https://skills.sh/shadcn-ui/ui/shadcn) | Componentes, personalização e integração Tailwind | 177 mil | 130 mil |
| [nodejs-backend-patterns — wshobson/agents](https://skills.sh/wshobson/agents/nodejs-backend-patterns) | Express, autorização, erros, persistência e injeção de dependências | 52 mil | 43 mil |
| [architecture-patterns — wshobson/agents](https://skills.sh/wshobson/agents/architecture-patterns) | Clean Architecture, casos de uso, portas e adaptadores | 26 mil | 43 mil |
| [supabase-postgres-best-practices — Supabase](https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices) | Índices, integridade, transações e concorrência | 513 mil | 3,2 mil |

## Compatibilidade e limites

### React

Aplicar orientações compatíveis com React 18 e Vite. Não adotar Next.js, Server Components ou APIs de versões posteriores automaticamente. A separação componente/hook é uma regra do projeto, complementada por esta skill.

### shadcn/ui

O catálogo redirecionou a origem `shadcn/ui` para `shadcn-ui/ui`. Usar a origem verificada antes da instalação.

A skill contém comandos executáveis e apresentava alertas nas auditorias Socket/Snyk do catálogo. Revisar seu conteúdo antes de aprovar a instalação; popularidade e origem oficial não dispensam essa revisão.

A instalação da skill é diferente da configuração de shadcn/Tailwind no projeto. Ambas precisam de escopo aprovado. Preservar CSS legado e revisar resets, tokens e compatibilidade com React 18/Vite 5.

Gráficos shadcn não substituem diretamente o grafo SVG com `d3-force`.

### Node.js e arquitetura

`nodejs-backend-patterns` complementa a separação de responsabilidades com exemplos de middleware, erros, autorização e persistência.

`architecture-patterns` apresenta Clean Architecture e arquitetura hexagonal, mas inclui exemplos Python. Adaptar princípios para JavaScript ESM, sem trocar a stack ou criar microserviços.

Exemplos TypeScript não autorizam migrar a linguagem. Sugestões de testes unitários não substituem a regra local de testes exclusivamente de integração.

### PostgreSQL

A skill da Supabase também contém boas práticas gerais de PostgreSQL e não exige usar Supabase. Aplicar apenas o que fizer sentido ao banco atual com driver `pg`; não introduzir RLS ou serviços adicionais automaticamente.

## Comandos propostos, somente após autorização

```powershell
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
npx skills add shadcn-ui/ui --skill shadcn
npx skills add wshobson/agents --skill nodejs-backend-patterns
npx skills add wshobson/agents --skill architecture-patterns
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
```

Instalar apenas as skills escolhidas, após confirmar destino, revisar o conteúdo e apresentar possíveis alterações em arquivos de configuração/lock. Não usar flags de aceite automático como substituto da aprovação.

## Continuidade

- Carregar apenas skills pertinentes ao trabalho em execução.
- Front-end: carregar skills de React e shadcn apenas quando pertinentes à alteração.
- Back-end: carregar skills de Node.js e arquitetura; carregar a de PostgreSQL somente quando houver trabalho relacionado ao banco.
- Não carregar skills de front em tarefas exclusivas de back-end, nem o inverso. Em tarefas full-stack, carregar cada skill na etapa correspondente, não todo o conjunto antecipadamente.
- Reavaliar conteúdo e compatibilidade em atualizações; não atualizar automaticamente.
- Registrar escolhas efetivamente aprovadas e instaladas, sem confundir recomendação com estado atual.
- Não acrescentar Turborepo, ORM ou nova ferramenta de testes apenas por recomendação de uma skill.
