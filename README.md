# FinanceOS

Projeto pessoal de aprendizado desenvolvido com IA, sob minha direção. Reúne o que entra, o que sai e o saldo projetado para os próximos seis meses em uma aplicação local de organização financeira.

![Dashboard com dados fictícios](docs/screenshots/dashboard.png)

## O que dá para experimentar

- Cadastrar contas, registrar transferências e classificar transações.
- Importar CSV e OFX, revisar duplicidades e confirmar os lançamentos.
- Acompanhar orçamentos, metas, relatórios e fechamento mensal.
- Projetar receitas, despesas e saldo em seis meses e simular uma compra parcelada sem salvar a simulação.
- Exportar e restaurar um backup pela aplicação.

[Projeção em desktop](docs/screenshots/projecao.png) · [Projeção no celular](docs/screenshots/projecao-mobile.png)

## Rodar a demonstração

Use Node.js 24, npm e PostgreSQL 16 local. Crie um banco vazio chamado `financeos_demo` e use um usuário com permissão para aplicar as migrations existentes nesse banco. No PowerShell:

```powershell
npm ci
Copy-Item .env.example .env
# Ajuste a porta e a senha do seu banco de demonstração no .env.
npx prisma migrate deploy
npm run db:seed
npx next dev -H 127.0.0.1
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000). O seed simula seis meses de receitas, despesas e orçamentos. A demonstração roda em modo local com dados fictícios e dispensa chaves de IA.

## Arquitetura e aprendizados

A interface usa Next.js App Router, React, TypeScript e Tailwind. A persistência usa Prisma e PostgreSQL. Playwright cobre os fluxos no navegador.

As regras centrais ficam em TypeScript e podem ser testadas independentemente da interface. Separei lançamentos confirmados de estimativas, saldo de caixa de resultado mensal e a simulação do cenário-base. A revisão dos extratos antes da confirmação reduz o risco de duplicar lançamentos. As integrações de IA são opcionais.

## Testes

Execute em um PostgreSQL 16 dedicado à validação e com acesso administrativo local, pois os scripts criam e preparam o banco `financeos_test`. Use uma sessão separada da demonstração. Exemplo para um cluster de teste isolado na porta 56479:

```powershell
$env:LOCAL_POSTGRES_PORT = "56479"
$env:DATABASE_URL = "postgresql://postgres@127.0.0.1:56479/financeos_test?schema=public"
$env:TEST_DATABASE_URL = $env:DATABASE_URL
$env:DEV_USER_ID = "qa"
$env:WORKER_TOKEN = [guid]::NewGuid().ToString()
$env:CRON_SECRET = [guid]::NewGuid().ToString()
$env:AI_PROVIDER = "mock"
npx playwright install chromium
npm run verify
npm run test:e2e:full
npm run test:recovery
npm run build
npm audit
```

O script de recuperação limpa as tabelas do banco de testes. Veja [o relatório de validação](docs/validacao.md).

## Limitações

Projeto de portfólio para execução local com dados fictícios. O modo de desenvolvimento usa um usuário local e a aplicação não foi homologada para uso com dados reais ou exposição pública.


