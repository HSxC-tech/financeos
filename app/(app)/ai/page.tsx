import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { Sparkles } from "lucide-react";

export default function AIPage() {
  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.ai} />
      <div className="grid place-items-center gap-3 rounded-lg border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
          <Sparkles className="size-5" />
        </div>
        <div className="grid gap-1">
          <h2 className="text-sm font-semibold text-neutral-900">Módulo de IA em preparação</h2>
          <p className="max-w-md text-[13px] text-neutral-500">
            Esta área será disponibilizada com assistentes locais e categorização inteligente após a consolidação das regras contábeis desta release.
          </p>
        </div>
      </div>
    </div>
  );
}
