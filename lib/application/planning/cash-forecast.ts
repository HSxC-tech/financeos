export type ForecastSource =
  | "PLANNED_INCOME"
  | "COMMITMENT"
  | "RECURRENCE"
  | "CARD_INSTALLMENT"
  | "DEBT_INSTALLMENT";

export type ForecastEvent = {
  date: string; // YYYY-MM-DD
  deltaCents: number;
  source: ForecastSource;
  sourceId: string;
  confidence: number;
};

export type ForecastDayPoint = {
  date: string;
  openingBalanceCents: number;
  events: ForecastEvent[];
  closingBalanceCents: number;
};

export function buildCashForecast(input: {
  openingBalanceCents: number;
  from: string;
  days: number;
  events: ForecastEvent[];
}): ForecastDayPoint[] {
  const horizonDays = Math.min(Math.max(1, input.days), 90);
  const startDate = new Date(`${input.from}T00:00:00Z`);

  const eventsByDate = new Map<string, ForecastEvent[]>();

  for (const event of input.events) {
    const list = eventsByDate.get(event.date) ?? [];
    list.push(event);
    eventsByDate.set(event.date, list);
  }

  for (const [, list] of eventsByDate.entries()) {
    list.sort((a, b) => {
      if (a.source !== b.source) return a.source.localeCompare(b.source);
      return a.sourceId.localeCompare(b.sourceId);
    });
  }

  const result: ForecastDayPoint[] = [];
  let currentBalance = input.openingBalanceCents;

  for (let i = 0; i < horizonDays; i++) {
    const dayDate = new Date(startDate.getTime() + i * 86400000);
    const dateStr = dayDate.toISOString().slice(0, 10);

    const dayEvents = eventsByDate.get(dateStr) ?? [];
    const dayDelta = dayEvents.reduce((sum, e) => sum + e.deltaCents, 0);

    const startBal = currentBalance;
    const endBal = startBal + dayDelta;
    currentBalance = endBal;

    result.push({
      date: dateStr,
      openingBalanceCents: startBal,
      events: dayEvents,
      closingBalanceCents: endBal,
    });
  }

  return result;
}
