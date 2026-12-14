import {
  AccountType,
  CategoryKind,
  Direction,
  ImportStatus,
  ReviewStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";

export const accountTypeLabels: Record<AccountType, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  CASH: "Dinheiro",
  CREDIT_CARD: "Cartão de crédito",
  INVESTMENT: "Investimentos",
  WALLET: "Carteira digital",
  OTHER: "Outra",
};

export const categoryKindLabels: Record<CategoryKind, string> = {
  INCOME: "Receita",
  EXPENSE: "Despesa",
  TRANSFER: "Transferência",
  INVESTMENT: "Investimento",
  GOAL: "Meta",
  DEBT: "Dívida",
  OTHER: "Outra",
};

export const transactionTypeLabels: Record<TransactionType, string> = {
  INCOME: "Receita",
  EXPENSE: "Despesa",
  TRANSFER: "Transferência",
  INVESTMENT: "Investimento",
  REDEMPTION: "Resgate",
  GOAL_CONTRIBUTION: "Contribuição para meta",
  REFUND: "Reembolso",
  ADJUSTMENT: "Ajuste",
  DEBT_PAYMENT: "Pagamento de dívida",
};

export const directionLabels: Record<Direction, string> = {
  IN: "Entrada",
  OUT: "Saída",
  NEUTRAL: "Sem impacto",
};

export const importStatusLabels: Record<ImportStatus, string> = {
  UPLOADED: "Enviado",
  PARSED: "Processado",
  REVIEWING: "Em revisão",
  CONFIRMED: "Confirmado",
  FAILED: "Com erro",
};

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  AUTO_CONFIRMED: "Confirmada automaticamente",
  REVIEW_LATER: "Revisar depois",
  NEEDS_REVIEW: "Precisa de revisão",
  REVIEWED: "Revisada",
};

export const transactionStatusLabels: Record<TransactionStatus, string> = {
  PENDING: "Pendente",
  CONFIRMED: "Confirmada",
  IGNORED: "Ignorada",
  DELETED: "Excluída",
  NEEDS_REVIEW: "Precisa de revisão",
};

export const accountTypeLabel = (value: AccountType) => accountTypeLabels[value];
export const categoryKindLabel = (value: CategoryKind) => categoryKindLabels[value];
export const transactionTypeLabel = (value: TransactionType) => transactionTypeLabels[value];
export const directionLabel = (value: Direction) => directionLabels[value];
export const importStatusLabel = (value: ImportStatus) => importStatusLabels[value];
export const reviewStatusLabel = (value: ReviewStatus) => reviewStatusLabels[value];
export const transactionStatusLabel = (value: TransactionStatus) => transactionStatusLabels[value];
