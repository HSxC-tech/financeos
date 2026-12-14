"use client";

import { CategorySpendingChart } from "./finance/category-spending-chart";

export function CategoryChart({ data }: { data: { name: string; total: number }[] }) {
  return <CategorySpendingChart data={data} />;
}
