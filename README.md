# FinanceOS

O FinanceOS é uma aplicação local para organizar contas e extratos, acompanhar o orçamento e estimar quanto dinheiro pode sobrar nos próximos seis meses. Desenvolvi o projeto para aprender a transformar regras financeiras em software testável, com IA apoiando a implementação e a revisão sob minha direção.

**Next.js · React · TypeScript · Tailwind CSS · Prisma · PostgreSQL · Playwright**

![Dashboard do FinanceOS com receitas, despesas e saldo de contas fictícias](docs/screenshots/dashboard.png)

[Rodar localmente](#rodar-localmente) · [Entender o projeto](#como-o-projeto-foi-construído) · [Ver evidências de validação](docs/validacao.md)

## O que dá para experimentar

1. **Organizar movimentações.** Cadastre uma conta, registre transações e transferências ou importe um CSV ou OFX. Revise as linhas e possíveis duplicidades antes de confirmar.
2. **Entender o mês.** Compare receitas, despesas e saldo. Registre orçamentos e metas e consulte relatórios e fechamentos mensais.
3. **Testar uma decisão.** Abra a projeção de seis meses e simule uma compra parcelada. Compare o cenário com e sem a compra sem gravar lançamentos.
4. **Levar seus dados.** A aplicação permite exportar e restaurar um backup. Experimente essas operações apenas com os dados fictícios da demo.

| Projeção no desktop | Projeção no celular |
| --- | --- |
| ![Gráfico e tabela de projeção no desktop](docs/screenshots/projecao.png) | ![Gráfico de projeção no celular](docs/screenshots/projecao-mobile.png) |

## Rodar localmente

Você vai precisar de **Node.js 24**, **npm** e **PostgreSQL 16** em execução local. Crie um banco vazio chamado `financeos_demo` e use um usuário com permissão para aplicar as migrations nesse banco. No PowerShell:

```powershell
git clone https://github.com/HSxC-tech/financeos.git
Set-Location financeos
npm ci
Copy-Item .env.example .env
```

Edite o `.env` local com o usuário, a senha e a porta do seu PostgreSQL. Depois rode:

```powershell
npx prisma migrate deploy
npm run db:seed
npx next dev -H 127.0.0.1
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000). O seed cria uma conta de demonstração com 120 lançamentos fictícios, 10 por mês de janeiro a dezembro do ano corrente, e um orçamento mensal de alimentação. Selecione o ano inteiro no filtro de período para comparar os meses. Comece pelo Dashboard e siga para **Projeção** e **Simulação de compra**. Para testar a revisão de importação, use o [extrato OFX fictício](tests/fixtures/sample-statement.ofx).

**Prefere começar sem lançamentos?** Substitua `npm run db:seed` por `node --env-file=.env scripts/ensure-dev-user.mjs`. Esse comando cria apenas o usuário local em uma base nova. Use o mesmo banco de demonstração dedicado.

## Como o projeto foi construído

- **Interface.** O Next.js App Router organiza as páginas e ações. React e Tailwind cuidam da apresentação no desktop e no celular.
- **Regras financeiras.** Serviços TypeScript calculam saldos, orçamentos e projeções. O cálculo distingue valores confirmados de estimativas e resultado mensal de saldo acumulado.
- **Persistência.** Prisma e PostgreSQL guardam os registros. Uma importação passa por revisão antes de virar lançamento. A simulação usa os dados da projeção como ponto de partida e mantém o cenário-base intacto.
- **Aprendizado com IA.** Usei IA na implementação e na revisão, com direção humana sobre o produto e os critérios de aceite. O núcleo financeiro dispensa chaves e serviços de IA para funcionar.

## Validação

Na instalação limpa documentada, passaram **329 testes unitários, 83 de integração e 73 no navegador**. O build e o ensaio de recuperação também passaram. O [relatório de validação](docs/validacao.md) reúne os resultados, as limitações e os comandos para reproduzir os testes em um banco separado.

## Dados e limites

O repositório reúne código, configurações de exemplo e dados fictícios de demonstração. As capturas foram produzidas com a base sintética. Guarde sua configuração local no `.env` e mantenha extratos e backups pessoais fora do Git.

O FinanceOS é uma demonstração local de portfólio. A configuração de desenvolvimento usa um usuário local e foi validada com dados fictícios. Uso com dados reais ou implantação pública da aplicação exigiria uma avaliação própria.
