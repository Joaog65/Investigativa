# AGENTS

Site para levantamento de informações de famílias para uso estratégico em GTA RP.

## Regras gerais
- Após qualquer finalização de feature, informar o responsável pelo projeto e solicitar confirmação antes de fazer commit ou push.
- Todo commit deve seguir o padrão Conventional Commits (ex.: `feat: ...`, `fix: ...`, `docs: ...`, `chore: ...`, `refactor: ...`, `test: ...`), com mensagem clara sobre o que foi alterado.
- Os testes devem ser apenas de integração e devem ser criados para assegurar que as features funcionem de maneira correta.

## Fluxo de trabalho e aprovações

1. **Analisar** os requisitos relevantes, o código, as dependências e os impactos.

2. **Alinhar antes de implementar.** Discutir novos requisitos ou alterações nas decisões já estabelecidas com o responsável pelo projeto. Antes de desenvolver uma funcionalidade complexa, apresentar um plano que aborde:
   - Objetivo;
   - Arquivos afetados;
   - Alterações no banco de dados;
   - Endpoints;
   - Regras de negócio;
   - Testes;
   - Riscos.

   Obter aprovação antes de prosseguir.

3. **Implementar** o escopo aprovado, sem realizar alterações desnecessárias ou solicitar aprovações repetidamente. As atualizações na documentação que reflitam esse escopo já estão incluídas na aprovação. Novas decisões sobre o produto ou a arquitetura ainda precisam ser discutidas.

4. **Validar** as alterações e atualizar os documentos responsáveis pelas áreas afetadas. Registrar mudanças significativas na documentação correspondente.

5. **Se algum teste ou validação falhar:**
   - Interromper a entrega e **não** fazer commit/push.
   - Informar imediatamente o responsável pelo projeto, descrevendo o teste que falhou, o erro observado e o impacto.
   - Refazer/corrigir a feature em trabalho (ajustando o código ao escopo aprovado) e revalidar.
   - Só prosseguir para a solicitação de commit/push após os testes passarem e com confirmação do responsável pelo projeto.
