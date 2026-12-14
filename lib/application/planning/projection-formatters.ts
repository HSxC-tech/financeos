export function formatForecastSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    REALIZED: "Realizado",
    PLANNED_INCOME: "Renda planejada",
    COMMITMENT: "Compromisso",
    RECURRENCE: "Recorrência",
    CARD_INSTALLMENT: "Parcela de cartão",
    DEBT_INSTALLMENT: "Parcela de dívida",
    HISTORICAL_ESTIMATE: "Estimativa histórica",
    SIMULATION: "Simulação",
  };
  return labels[source] ?? "Outra movimentação";
}

export function formatConfidenceLabel(confidence: "HIGH" | "MEDIUM" | "LOW"): string {
  const labels = { HIGH: "Alta", MEDIUM: "Média", LOW: "Baixa" };
  return labels[confidence];
}

export function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1, 1));
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}
