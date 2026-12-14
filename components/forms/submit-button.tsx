"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ label, pendingLabel = "Enviando...", className = "btn", disabled = false }: { label: string; pendingLabel?: string; className?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={disabled || pending} aria-busy={pending}>{pending ? pendingLabel : label}</button>;
}

export function ConfirmSubmitButton({ label, confirmation, pendingLabel = "Enviando...", className = "btn", disabled = false }: { label: string; confirmation: string; pendingLabel?: string; className?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={disabled || pending} aria-busy={pending} onClick={(event) => { if (!pending && !window.confirm(confirmation)) event.preventDefault(); }}>{pending ? pendingLabel : label}</button>;
}
