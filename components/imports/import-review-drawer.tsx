"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/elements/primitives";

type ReviewRow = {
  id: string;
  parsedDate: string | null;
  parsedDescription: string | null;
  parsedAmount: number | null;
  suggestedCategoryId: string | null;
  suggestedType: string | null;
  included: boolean;
  ignored: boolean;
  rawDescription: string | null;
  rawHistory: string | null;
};

export function ImportReviewDrawer({
  batchId,
  row,
  categories,
  transactionTypes,
}: {
  batchId: string;
  row: ReviewRow;
  categories: { id: string; name: string }[];
  transactionTypes: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  const save = async (formData: FormData) => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/imports/${batchId}/rows/${row.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          parsedDate: String(formData.get("parsedDate") || "") || undefined,
          parsedDescription: String(formData.get("parsedDescription") || "") || undefined,
          parsedAmount: String(formData.get("parsedAmount") || "") || undefined,
          suggestedCategoryId: String(formData.get("suggestedCategoryId") || "") || null,
          suggestedType: String(formData.get("suggestedType") || "") || null,
          included: formData.get("included") === "on",
          ignored: formData.get("ignored") === "on",
        }),
      });
      setSaving(false);
      if (!response.ok) {
        setError("Não foi possível salvar a revisão. Confira os campos e tente novamente.");
        return;
      }
      setOpen(false);
      startTransition(() => {
        router.refresh();
      });
    } catch {
      setSaving(false);
      setError("Erro ao conectar com o servidor.");
    }
  };

  return (
    <>
      <button className="button-secondary" type="button" onClick={() => setOpen(true)}>
        Revisar
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/30"
          role="dialog"
          aria-modal="true"
          aria-label="Revisar transação"
        >
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black">Revisar transação</h3>
                <p className="text-sm text-slate-500">
                  Ajuste a leitura do extrato sem apagar os dados originais.
                </p>
              </div>
              <button
                className="button-secondary"
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar revisão"
              >
                Fechar
              </button>
            </div>
            <form action={save} className="mt-6 grid gap-3">
              <div>
                <label className="text-sm font-bold" htmlFor={`date-${row.id}`}>
                  Data
                </label>
                <input
                  id={`date-${row.id}`}
                  className="input"
                  name="parsedDate"
                  type="date"
                  defaultValue={row.parsedDate || ""}
                />
              </div>
              <div>
                <label className="text-sm font-bold" htmlFor={`description-${row.id}`}>
                  Descrição
                </label>
                <input
                  id={`description-${row.id}`}
                  className="input"
                  name="parsedDescription"
                  defaultValue={row.parsedDescription || ""}
                />
              </div>
              <div>
                <label className="text-sm font-bold" htmlFor={`amount-${row.id}`}>
                  Valor
                </label>
                <input
                  id={`amount-${row.id}`}
                  className="input"
                  name="parsedAmount"
                  type="number"
                  step="0.01"
                  defaultValue={row.parsedAmount ?? ""}
                />
              </div>
              <div>
                <label className="text-sm font-bold" htmlFor={`category-${row.id}`}>
                  Categoria
                </label>
                <select
                  id={`category-${row.id}`}
                  className="input"
                  name="suggestedCategoryId"
                  defaultValue={row.suggestedCategoryId || ""}
                >
                  <option value="">Sem categoria</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-bold" htmlFor={`type-${row.id}`}>
                  Tipo
                </label>
                <select
                  id={`type-${row.id}`}
                  className="input"
                  name="suggestedType"
                  defaultValue={row.suggestedType || ""}
                >
                  <option value="">Sem tipo</option>
                  {transactionTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <label>
                  <input name="included" type="checkbox" defaultChecked={row.included} /> Incluir
                </label>
                <label>
                  <input name="ignored" type="checkbox" defaultChecked={row.ignored} /> Ignorar
                </label>
              </div>
              <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">
                <p>
                  <strong>Descrição original:</strong> {row.rawDescription || "Não informada"}
                </p>
                <p>
                  <strong>Histórico original:</strong> {row.rawHistory || "Não informado"}
                </p>
              </div>
              {error && (
                <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
                  {error}
                </p>
              )}
              <Button type="submit" loading={saving} disabled={saving}>
                {saving ? "Salvando revisão..." : "Salvar revisão"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
