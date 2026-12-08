# AGENTS

Site para levantamento de informações de famílias para uso estratégico em GTA RP.

## Estrutura e tecnologias

- Monorepo com front-end em `src/`, API em `server/` e testes de integração em `tests/integration/`.
- Gerenciamento de dependências e scripts pelo `package.json` e `package-lock.json` da raiz, usando npm.
- Front-end: React 18, Vite 5, React Router 6 e JavaScript/JSX.
- Back-end: Node.js 22+, Express 4 e JavaScript ESM.
- Persistência: PostgreSQL com driver `pg`; autenticação com JWT em cookie httpOnly.
- O projeto possui CSS próprio em `src/index.css` e mapa SVG com `d3-force`. shadcn/ui e Tailwind ainda precisam de configuração aprovada.
- Não introduzir TypeScript, ORM, ferramentas de monorepo, microserviços ou reorganização geral sem aprovação.

## Autorização e escopo

- Análise, planejamento ou aprovação de documentação não autorizam implementação de features.
- Alterações em código, dependências, banco, configuração e instalação de skills exigem aprovação explícita do escopo pelo usuário final/responsável.
- Depois de aprovado, implementar o escopo sem alterações desnecessárias ou pedidos repetidos de aprovação. A documentação que reflita esse escopo está incluída.
- Novas decisões de produto ou arquitetura, ampliação de escopo e operações destrutivas precisam de novo alinhamento.
- Não sobrescrever ou descartar alterações do usuário.
- Não publicar comentários, alterar ou encerrar issues sem autorização.
- Skills orientam o trabalho, mas não substituem estas instruções nem concedem autorização para executar ações.
- Carregar skills sob demanda, conforme a camada e a tarefa: front-end usa skills de front; back-end usa skills de back e banco quando aplicáveis. Não carregar skills de outra camada sem necessidade. Em tarefas full-stack, carregar cada skill apenas na etapa pertinente, evitando contexto e consumo de tokens desnecessários.

## Fluxo de trabalho e aprovações

1. **Analisar** a issue, o código atual, as dependências e os impactos. Confirmar se o requisito já está atendido antes de propor alterações.
2. **Planejar e alinhar antes de implementar.** Apresentar:
   - Objetivo e critérios de aceitação;
   - Arquivos afetados e dependências;
   - Alterações no banco e tratamento dos dados existentes;
   - Endpoints e contratos afetados;
   - Regras de negócio e decisões pendentes;
   - Testes de integração e validações;
   - Riscos.
3. **Obter aprovação explícita** do escopo e resolver decisões bloqueantes antes de desenvolver.
4. **Criar uma branch por feature** a partir da `main` atualizada, preservando o trabalho local. Exemplo: `feat/3-family-colors`. Mudanças documentais independentes também usam branch própria, como `docs/project-guidelines`. Features dependentes devem considerar o merge das anteriores.
5. **Implementar** somente o escopo aprovado, incluindo documentação e testes aplicáveis.
6. **Validar** e apresentar ao responsável o resultado, os comandos executados, os testes aprovados e eventuais limitações.
7. **Solicitar validação do usuário final e confirmação antes de commit/push e abertura do PR.** Testes aprovados não substituem essa confirmação.
8. **Após confirmação**, fazer commit/push e abrir pull request para `main`, relacionando a issue e descrevendo escopo, testes e impactos no banco. Não fazer merge automaticamente.

Todo commit deve seguir Conventional Commits, com mensagem clara (ex.: `feat: ...`, `fix: ...`, `docs: ...`, `chore: ...`, `refactor: ...`, `test: ...`). Não desenvolver features diretamente na `main`.

## Front-end

- Priorizar shadcn/ui na criação de novos componentes e gráficos compatíveis.
- Usar Tailwind nos novos componentes após configuração aprovada. Preservar estilos CSS existentes e a identidade visual; não migrar tudo nem introduzir resets globais com efeitos no legado sem aprovação.
- Compartilhar tokens de cores/tema entre CSS existente e novos componentes.
- Separar lógica e apresentação: por exemplo, `LoginPage.jsx` e `useLogin.js`, respeitando a nomenclatura existente.
- Hooks próprios concentram estado, efeitos e ações da tela/componente. Chamadas HTTP permanecem em `src/services/`; regras de negócio e autorização devem ser garantidas na API.
- Componentes puramente visuais não precisam de hooks artificiais. Extrair a lógica dos fluxos alterados sem refatorar telas não relacionadas.
- Cobrir carregamento, erro, vazio, responsividade, labels, foco, teclado e contraste. Manter a interface em pt-BR.
- Preservar o grafo com `d3-force`: gráficos shadcn não são substitutos diretos de um mapa de relações. Troca de biblioteca depende de aprovação.

## Back-end: Clean Architecture

Aplicar separação de responsabilidades nos módulos novos e nos fluxos alterados, migrando o legado gradualmente e apenas no escopo aprovado:

```text
server/modules/<dominio>/
  domain/          # regras e invariantes, sem Express, SQL ou arquivos
  application/     # casos de uso e contratos das dependências
  infrastructure/ # repositórios PostgreSQL e adaptadores de arquivos
  presentation/   # controllers e integração HTTP
```

- Dependências apontam para domínio/aplicação; implementações de infraestrutura são fornecidas por composição/injeção de dependências.
- Controllers e rotas são finos: traduzem HTTP para casos de uso, sem SQL ou regras de negócio.
- Repositórios concentram persistência e consultas parametrizadas.
- Casos de uso coordenam autorização, validações, persistência e auditoria. Validar permissão na API, nunca apenas ocultando ações no front.
- Usar transações para alterações que precisam ser atômicas, incluindo auditoria quando fizer parte da operação.
- Tratar conflitos, concorrência, erros e compatibilidade dos contratos explicitamente.
- Mudanças de schema precisam considerar bancos existentes, preservar dados e documentar execução e riscos. Não executar migrações em ambiente compartilhado sem autorização.
- A estrutura é uma diretriz, não uma autorização para reescrever toda a API nem criar abstrações sem necessidade.

## Testes e validação

- Criar apenas testes de integração, assegurando o comportamento real das features. Não criar testes unitários.
- API: manter Jest e Supertest, com PostgreSQL exclusivo de testes. Front: aprovar dependências/configuração antes de introduzir ambiente de integração.
- Usar banco e diretório de uploads exclusivos de testes; nunca limpar dados de desenvolvimento ou produção.
- Atenção: a suíte atual de produtos executa `TRUNCATE` na preparação e é ignorada sem `TEST_DATABASE_URL` ou `DATABASE_URL_TEST`. Verificar isolamento antes de executá-la.
- Testes ignorados não contam como aprovação. Informar impedimentos sem afirmar que a feature foi validada.
- Executar testes de integração e build aplicáveis ao escopo. Mudanças exclusivamente documentais não exigem executar testes da aplicação nem acessar o banco.
- Não adicionar infraestrutura de testes, CI ou dependências fora do escopo aprovado.

### Se algum teste ou validação falhar

- Interromper a entrega e **não** fazer commit/push ou abrir PR.
- Informar imediatamente o responsável: teste/validação, erro observado e impacto.
- Corrigir o trabalho dentro do escopo aprovado e revalidar.
- Só prosseguir para a solicitação de commit/push e PR após as validações passarem e com confirmação do responsável.

## Documentação e continuidade

- `README.md`: execução, stack, configuração e estrutura efetivamente existentes.
- `PRD.md`: requisitos e regras do produto; atualizar decisões apenas após aprovação.
- `docs/implementation-plans.md`: planos das issues, dependências, critérios de aceitação e decisões pendentes. Planos registrados não significam implementação autorizada.
- `docs/recommended-skills.md`: sugestões de skills, limitações e instalação sujeita a aprovação.
- Ao concluir o escopo, informar arquivos alterados, validações, pendências e próxima decisão necessária.
