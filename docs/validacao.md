# Relatório de Validação · FinanceOS

Documento de verificação da versão de portfólio executada em ambiente local limpo com dados exclusivamente fictícios.

## Ambiente de validação

- **Runtime:** Node.js `v24.11.1`, npm
- **Banco de dados:** PostgreSQL `16.14` isolado em loopback (`financeos_demo` para demonstração e `financeos_test` para suíte automatizada)
- **Escopo dos dados:** exclusivamente sintéticos (`prisma/seed.ts` com usuário `demo` / `Alex Demo`, conta `Conta principal`, seis meses de lançamentos, orçamentos e regras fictícias; Playwright com `e2e-user`)

## Comandos executados e resultados

Validação executada a partir de uma cópia limpa extraída do pacote final (sem `node_modules`, `.next*`, `.git` ou `.env`):

| Etapa | Comando | Resultado |
|---|---|---|
| Instalação limpa | `npm ci` | 398 pacotes instalados; `@prisma/client` gerado |
| Typecheck pré-`.next` | `npm run typecheck` (`tsc --noEmit`) | Aprovado sem pasta `.next` ou `.next-e2e` |
| Migrations e seed | `npx prisma migrate deploy` + `npm run db:seed` | 14 migrations verificadas e seed sintético aplicado em `financeos_demo` |
| Verificação estática e testes | `npm run verify` | `typecheck` OK, `eslint --max-warnings=0` OK, `329` testes unitários OK, `83` testes de integração OK, `prisma validate` OK |
| E2E completo (Playwright) | `npm run test:e2e:full` | `73/73` aprovados (`core`, `analytics`, `family`, `planning`, `imports`, `backup`) |
| Recuperação em base limpa | `npm run test:recovery` | `329` unitários + `83` integração + `3` recuperação (`HARD-007`) aprovados |
| Build de produção | `npm run build` | Aprovado (`next build` `15.5.29`, 35 rotas compiladas, 12 estáticas) |
| Auditoria de dependências | `npm audit` / `npm run audit:security` | `found 0 vulnerabilities` após correção do override de `sharp` |
| Smoke HTTP da demonstração | `npx next dev -H 127.0.0.1` | `HTTP 200` em `/dashboard`, `/projection`, `/transactions`, `/imports`, `/accounts`, `/credit-cards`, `/categories`, `/budgets`, `/debts`, `/goals`, `/reports`, `/closing` e `/api/exports/finance` |

As capturas em [docs/screenshots/](screenshots/dashboard.png) (`dashboard.png`, `projecao.png` e `projecao-mobile.png`) foram regeneradas a partir da demonstração com os gráficos SVG renderizados e sem o indicador de desenvolvimento do Next.js.

## Cobertura dos fluxos no ambiente sintético

- **Contas:** criação, renomeação, arquivamento, visibilidade privada/compartilhada e dashboard individual (`account-cards`, `account-category-lifecycle`, `account-dashboard`, `account-scope-selector`, `analytics-accounts`, `household-account-scope`).
- **Transações:** lançamento manual, edição, preservação da descrição original e notas, transferências pareadas atômicas, filtros e exportação CSV (`transaction-form`, `transaction-form-elements`, `transaction-table-elements`, `transaction-description-notes`, `transaction-filters-export`, `transfer-pairing`).
- **Importação:** upload OFX/CSV, detecção e decisão explícita de duplicidade, revisão em lote, paginação, confirmação idempotente e manutenção da rastreabilidade (`import-ofx`, `import-bulk-review`, `import-duplicate-decision`, `import-mobile-review`, `import-pagination`, `import-review-confirmation`, `imported-transaction-lifecycle`).
- **Orçamento e metas:** criação, atualização e remoção de orçamentos mensais, regras e metas (`budget-goal-management`, `budget-planning`, `organized-pages`).
- **Relatórios e fechamento:** rankings analíticos, filtros persistidos na URL, controle de recorrências e fechamento mensal imutável (`analytics-dashboard`, `analytics-filters`, `analytics-reports`, `chart-foundation`, `recurrence-review`, `month-closing`).
- **Projeção:** horizonte de seis meses, faixas mínima/base/máxima, preservação de sinal em saldo negativo e detalhamento mensal (`dashboard-projection-summary`, `projection`).
- **Simulação:** simulação de compra parcelada (`PROJ-010`) sem persistir lançamentos e proteção quando não há contas ativas (`projection.spec.ts`).
- **Backup e restauração:** exportação JSON sem vazamento de segredos e restauração em base limpa com invariantes verificados (`finance-backup-restore.spec.ts`, `clean-install-and-recovery.test.ts`).

## Segurança, auditoria e apontamentos do `sharp`

1. **Auditoria inicial:** `12` ocorrências (`6 moderate`, `4 high`, `2 critical`).
2. **Após atualização de `next` (`15.5.29`) e `zod` (`4.6.7`):** restaram **2 apontamentos de severidade `high`** ligados ao pacote `sharp`:
   - `sharp <0.35.5` — `CVE-2026-96889` / `GHSA-wq5f-xc86-pv6w` (vulnerabilidade na dependência `librsvg`, CWE-416 / CWE-1395).
   - `next` — apontamento transitivo decorrente da dependência opcional em `sharp` vulnerável (`node_modules/next`).
3. **Avaliação sem atualização major:** `next@15.5.29` já declara `optionalDependencies: { "sharp": "^0.34.3 || ^0.35.5" }`. A versão `0.35.4` permanecia instalada apenas por um override legado (`"sharp": "0.35.4"`) em `package.json`. A remoção desse override resolveu `sharp@0.35.6` (patch na mesma série `0.35.x`, sem atualização major), zerando ambos os apontamentos (`found 0 vulnerabilities` em `npm audit` e `npm run audit:security`).

## Privacidade

- O pacote inclui apenas `.env.example` (valores fictícios) e `prisma/seed.ts` (dados sintéticos).
- Não há `.env`, histórico Git anterior, dumps, bancos locais, logs de QA ou dados financeiros reais.
- Varredura nos arquivos empacotados confirmou ausência de credenciais, tokens reais ou caminhos locais internos.

## Limitações conhecidas

- Projeto de portfólio para execução local com dados fictícios; em modo de desenvolvimento utiliza usuário local (`DEV_USER_ID`) e não foi homologado para uso público ou dados financeiros reais.
- `next dev` com `NEXT_DIST_DIR=.next-e2e` (usado pelo Playwright) atualiza `next-env.d.ts` e `tsconfig.json` localmente durante a execução E2E; o pacote distribuído é entregue sem pastas `.next*` e com `next-env.d.ts` / `tsconfig.json` compatíveis com instalação limpa.
- Em ambientes com `http_proxy` / `https_proxy` configurado no shell, o `webServer` do Playwright requer `NO_PROXY=127.0.0.1,localhost` (ou proxy desabilitado na sessão) para detectar corretamente o servidor local.
