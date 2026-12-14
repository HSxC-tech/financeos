import { ReactNode } from "react";

interface ChartEmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
}

export function ChartEmptyState({ title = "Sem dados", description = "Não há dados para exibir neste gráfico.", action }: ChartEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <h2 className="mb-2 text-lg font-black">{title}</h2>
      <p className="text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
