"use client";

export default function ProjectionError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" className="rounded-xl border border-rose-200 bg-white p-6">
      <h1 className="text-lg font-semibold text-slate-950">Não foi possível carregar sua projeção</h1>
      <p className="mt-2 text-sm text-slate-600">Tente novamente em instantes.</p>
      <button type="button" onClick={reset} className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Tentar novamente</button>
    </section>
  );
}
