import { Suspense } from "react";
import { DashboardAnalytics, DashboardAnalyticsLoading } from "@/components/dashboard/dashboard-analytics";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  return <Suspense fallback={<DashboardAnalyticsLoading />}><DashboardAnalytics query={query} /></Suspense>;
}
