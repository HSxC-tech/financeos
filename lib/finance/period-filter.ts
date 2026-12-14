export type PeriodPreset = "today" | "week" | "month" | "prev_month" | "quarter" | "half" | "year" | "custom";

export interface PeriodFilter {
  preset: PeriodPreset;
  from?: string;
  to?: string;
}

export interface ResolvedPeriodDate {
  gte: Date;
  lt: Date;
}

export function resolvePeriod(filter: PeriodFilter, now = new Date()): ResolvedPeriodDate | null {
  const { preset, from, to } = filter;

  switch (preset) {
    case "today": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);
      return { gte: start, lt: end };
    }

    case "week": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const dayOfWeek = start.getUTCDay();
      const diff = (dayOfWeek === 0 ? -6 : 1 - dayOfWeek) * 24 * 60 * 60 * 1000;
      start.setTime(start.getTime() + diff);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 7);
      return { gte: start, lt: end };
    }

    case "month": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
      return { gte: start, lt: end };
    }

    case "prev_month": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      return { gte: start, lt: end };
    }

    case "quarter": {
      const month = now.getUTCMonth();
      const quarterStartMonth = Math.floor(month / 3) * 3;
      const start = new Date(Date.UTC(now.getUTCFullYear(), quarterStartMonth, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), quarterStartMonth + 3, 1));
      return { gte: start, lt: end };
    }

    case "half": {
      const month = now.getUTCMonth();
      const halfStartMonth = month < 6 ? 0 : 6;
      const start = new Date(Date.UTC(now.getUTCFullYear(), halfStartMonth, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), halfStartMonth + 6, 1));
      return { gte: start, lt: end };
    }

    case "year": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 1));
      return { gte: start, lt: end };
    }

    case "custom":
      if (from && to) {
        const startDate = new Date(`${from}T00:00:00.000Z`);
        const endDate = new Date(`${to}T00:00:00.000Z`);
        endDate.setUTCDate(endDate.getUTCDate() + 1);
        return { gte: startDate, lt: endDate };
      }
      return null;

    default:
      return null;
  }
}

export function getPeriodDateWhere(filter: PeriodFilter, now = new Date()): { gte: Date; lt: Date } | undefined {
  const resolved = resolvePeriod(filter, now);
  return resolved
    ? { gte: resolved.gte, lt: resolved.lt }
    : undefined;
}
