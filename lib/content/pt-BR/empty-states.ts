export const emptyStateContent = {
  dashboard: { title: "Ainda não há movimentações neste período", description: "Isso pode ocorrer porque nenhuma transação foi cadastrada ou importada para o mês selecionado.", action: { href: "/transactions", label: "Cadastrar transação" } },
  transactions: { title: "Nenhuma transação encontrada", description: "Cadastre uma movimentação manual ou importe um extrato para começar o acompanhamento.", action: { href: "/imports", label: "Importar extrato" } },
  accounts: { title: "Nenhuma conta ativa cadastrada", description: "Crie uma conta para registrar saldos e movimentações com segurança.", action: undefined },
  categories: { title: "Nenhuma categoria ativa cadastrada", description: "Crie categorias para organizar receitas, despesas e investimentos.", action: undefined },
  imports: { title: "Nenhum lote de importação", description: "Envie um extrato CSV para revisar as linhas antes de confirmar as transações.", action: undefined },
} as const;
