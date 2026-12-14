import { ReactNode } from "react";

interface ChartCardProps {
  title: string;
  description?: string;
  insight?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, description, insight, actions, footer, children, className = "" }: ChartCardProps) {
  const id = `chart-card-${title.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className={`card ${className}`}>
      <div className="mb-4">
        <h2 id={id} className="text-lg font-black">
          {title}
        </h2>
        {description && <p className="text-slate-500">{description}</p>}
      </div>
      {insight && <div className="mb-4 rounded bg-slate-50 p-3 text-sm text-slate-600">{insight}</div>}
      {actions && <div className="mb-4 flex flex-wrap gap-2">{actions}</div>}
      <div aria-labelledby={id}>{children}</div>
      {footer && <div className="mt-4 pt-4 border-t border-slate-100">{footer}</div>}
    </div>
  );
}
