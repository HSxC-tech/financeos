export default function ProjectionLoading() {
  return (
    <div role="status" aria-label="Carregando projeção" className="grid gap-6 animate-pulse">
      <div className="h-16 rounded-xl bg-slate-200" />
      <div className="h-72 rounded-xl bg-white" />
      <div className="h-64 rounded-xl bg-white" />
      <span className="sr-only">Carregando projeção financeira</span>
    </div>
  );
}
