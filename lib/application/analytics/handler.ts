import { AnalyticsService } from "../../analytics/service";
import { AnalyticsQuery, AnalyticsDTO, CategoryBreakdown, AccountBreakdown, AccountsAnalyticsDTO, ReportsAnalyticsDTO } from "../../analytics/types";
import { PrismaClient } from "@prisma/client";

export async function handleAnalyticsQuery(query: AnalyticsQuery, prisma: PrismaClient = new PrismaClient()): Promise<AnalyticsDTO> {
  const service = new AnalyticsService(prisma);
  return service.analyze(query);
}

export async function handleCategoryBreakdown(query: AnalyticsQuery, prisma: PrismaClient = new PrismaClient()): Promise<CategoryBreakdown[]> {
  const service = new AnalyticsService(prisma);
  return service.getCategoryBreakdown(query);
}

export async function handleAccountBreakdown(query: AnalyticsQuery, prisma: PrismaClient = new PrismaClient()): Promise<AccountBreakdown[]> {
  const service = new AnalyticsService(prisma);
  return service.getAccountBreakdown(query);
}

export async function handleAccountsAnalytics(query: AnalyticsQuery, prisma: PrismaClient = new PrismaClient()): Promise<AccountsAnalyticsDTO> {
  const service = new AnalyticsService(prisma);
  return service.getAccountsAnalytics(query);
}

export async function handleReportsAnalytics(query: AnalyticsQuery, prisma: PrismaClient = new PrismaClient()): Promise<ReportsAnalyticsDTO> {
  return new AnalyticsService(prisma).getReportsAnalytics(query);
}
