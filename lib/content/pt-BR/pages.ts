export type PageContent = {
  title: string;
  description: string;
  help: string;
};

export const pageContent = {
  dashboard: { title: "Dashboard", description: "Acompanhe entradas, gastos, investimentos e saldos das contas selecionadas.", help: "Os indicadores mostram apenas movimentações confirmadas do período. Transferências não entram como receita nem despesa real." },
  projection: { title: "Projeção", description: "Veja quanto pode entrar, sair e sobrar nos próximos seis meses.", help: "Os valores realizados, confirmados e estimados aparecem separados. Estimativas usam seu histórico e podem mudar." },
  transactions: { title: "Transações", description: "Cadastre, filtre e revise todas as movimentações financeiras.", help: "Use transações para lançamentos individuais e a área de transferência para mover valores entre contas próprias." },
  accounts: { title: "Contas", description: "Crie, organize e acompanhe as contas usadas no seu controle financeiro.", help: "O saldo inicial é definido na criação. Arquivar uma conta impede novos lançamentos sem apagar o histórico." },
  creditCards: { title: "Cartões de crédito", description: "Gerencie cartões, faturas, fechamentos e compras parceladas.", help: "As compras geram parcelas determinísticas e os pagamentos de faturas são realizados via transferência neutra." },
  categories: { title: "Categorias", description: "Organize as movimentações sem alterar o histórico financeiro.", help: "Categorias arquivadas continuam visíveis em lançamentos antigos, mas não aparecem para novos registros." },
  imports: { title: "Importar extrato", description: "Envie um extrato, revise as linhas e confirme somente o que deve entrar no controle.", help: "O arquivo é analisado antes da confirmação. Linhas inválidas e possíveis duplicatas permanecem disponíveis para revisão." },
  reports: { title: "Relatórios", description: "Consulte o fechamento mensal e seus históricos.", help: "Esta área concentra o fechamento mensal e relatórios consolidados." },
  budgets: { title: "Orçamentos", description: "Defina limites mensais por categoria de despesa.", help: "O limite é comparado apenas com despesas confirmadas do mês e não inclui transferências." },
  debts: { title: "Dívidas e financiamentos", description: "Acompanhe saldos devedores, amortização de principal e encargos financeiros.", help: "A amortização de principal reduz o saldo devedor sem contar como consumo real de despesa." },
  goals: { title: "Metas", description: "Acompanhe objetivos financeiros e registre aportes.", help: "Os aportes são registrados de forma auditável e não alteram o histórico das demais movimentações." },
  settings: { title: "Configurações", description: "Gerencie preferências, orçamentos, metas e backups da sua base financeira.", help: "Configurações e dados são armazenados localmente com total privacidade." },
  ai: { title: "IA — Em breve", description: "A inteligência artificial não faz parte desta release.", help: "O FinanceOS está priorizando contas, saldos e importações confiáveis antes de adicionar recursos de IA." },
} satisfies Record<string, PageContent>;
