"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Field, Input } from "@/components/elements/primitives";

type Props = {
  initialMonth: string;
};

export function BudgetMonthFilter({ initialMonth }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const month = String(formData.get("month") || "");
    const params = new URLSearchParams(searchParams.toString());
    if (month) {
      params.set("month", month);
    } else {
      params.delete("month");
    }

    startTransition(() => {
      router.push(`/budgets?${params.toString()}`, { scroll: false });
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-3 rounded-lg border border-neutral-200 bg-white p-4">
      <div>
        <Field label="Mês exibido">
          <Input id="budget-filter-month" name="month" type="month" defaultValue={initialMonth} className="tabular-nums" />
        </Field>
      </div>
      <Button type="submit" variant="secondary" loading={isPending} disabled={isPending}>
        {isPending ? "Carregando..." : "Ver mês"}
      </Button>
    </form>
  );
}
