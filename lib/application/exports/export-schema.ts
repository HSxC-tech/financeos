export const FINANCE_EXPORT_VERSION = 1 as const;

export type FinanceExportV1 = {
  version: 1;
  exportedAt: string;
  ownerUserId: string;
  households: Record<string, unknown>[];
  accounts: Record<string, unknown>[];
  categories: Record<string, unknown>[];
  merchants: Record<string, unknown>[];
  transactions: Record<string, unknown>[];
  budgets: Record<string, unknown>[];
  goals: Record<string, unknown>[];
  recurrencePatterns: Record<string, unknown>[];
  expenseProfiles: Record<string, unknown>[];
  creditCards: Record<string, unknown>[];
  debts: Record<string, unknown>[];
  commitments: Record<string, unknown>[];
};

export type RestorePreview = {
  version: 1;
  counts: Record<string, number>;
  conflicts: Array<{ entity: string; id: string; reason: string }>;
  checksumValid: boolean;
  canApply: boolean;
};
