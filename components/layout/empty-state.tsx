import Link from "next/link";

export function EmptyState({ title, description, action }: { title: string; description: string; action?: { href: string; label: string } }) {
  return <section className="card grid gap-3 text-sm text-slate-600" aria-live="polite"><h2 className="text-lg font-black text-slate-950">{title}</h2><p>{description}</p>{action && <Link className="btn w-fit" href={action.href}>{action.label}</Link>}</section>;
}
