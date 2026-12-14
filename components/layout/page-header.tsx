import type { ReactNode } from "react";
import type { PageContent } from "@/lib/content/pt-BR/pages";

export function PageHeader({ content, action }: { content: PageContent; action?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-start md:justify-between md:gap-6 lg:gap-8">
      <div className="grid gap-2 flex-1 min-w-0">
        <h1 className="text-3xl font-black">{content.title}</h1>
        <p className="max-w-3xl text-slate-500">{content.description}</p>
        <details className="group w-fit text-sm text-slate-600">
          <summary className="cursor-pointer font-bold text-slate-900 underline decoration-slate-300 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Sobre esta página</summary>
          <p className="mt-3 max-w-3xl rounded-xl bg-slate-50 p-3 leading-6">{content.help}</p>
        </details>
      </div>
      {action && <div className="shrink-0 w-full md:w-auto">{action}</div>}
    </header>
  );
}
