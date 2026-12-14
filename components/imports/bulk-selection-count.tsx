"use client";

import { useEffect, useState } from "react";

function useSelectedRows(formId: string) {
  const [rowIds, setRowIds] = useState<string[]>([]);
  useEffect(() => {
    const update = () => setRowIds([...document.querySelectorAll<HTMLInputElement>(`input[form="${formId}"][data-bulk-row="true"]:checked`)].map((input) => input.value));
    document.addEventListener("change", update);
    update();
    return () => document.removeEventListener("change", update);
  }, [formId]);
  return rowIds;
}

export function BulkSelectionCount({ formId }: { formId: string }) {
  const count = useSelectedRows(formId).length;
  return <span className="text-sm text-slate-600" aria-live="polite">{count} transaç{count === 1 ? "ão selecionada" : "ões selecionadas"}</span>;
}

export function BulkReviewControls({ formId, categories, transactionTypes }: { formId: string; categories: { id: string; name: string }[]; transactionTypes: { value: string; label: string }[] }) {
  const rowIds = useSelectedRows(formId);
  const count = rowIds.length;
  const selectionLabel = `${count} transaç${count === 1 ? "ão selecionada" : "ões selecionadas"}`;
  const clearSelection = () => {
    document.querySelectorAll<HTMLInputElement>(`input[form="${formId}"][data-bulk-row="true"]:checked`).forEach((input) => {
      input.checked = false;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };

  return <>
    {rowIds.map((rowId) => <input key={rowId} type="hidden" name="rowId" value={rowId} />)}
    <BulkSelectionCount formId={formId} />
    <button className="button-secondary" type="submit" name="bulkAction" value="include" disabled={count === 0}>Incluir {selectionLabel}</button>
    <button className="button-secondary" type="submit" name="bulkAction" value="ignore" disabled={count === 0} onClick={(event) => { if (!window.confirm(`Ignorar ${selectionLabel}? Você poderá incluí-las novamente antes da confirmação final.`)) event.preventDefault(); }}>Ignorar {selectionLabel}</button>
    <select className="input max-w-48" name="bulkCategoryId" defaultValue="" aria-label="Categoria para as linhas selecionadas">
      <option value="">Definir categoria</option>
      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
    </select>
    <button className="button-secondary" type="submit" name="bulkAction" value="category" disabled={count === 0}>Aplicar categoria em {selectionLabel}</button>
    <select className="input max-w-40" name="bulkSuggestedType" defaultValue="" aria-label="Tipo para as linhas selecionadas">
      <option value="">Definir tipo</option>
      {transactionTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
    </select>
    <button className="button-secondary" type="submit" name="bulkAction" value="type" disabled={count === 0}>Aplicar tipo em {selectionLabel}</button>
    <button className="button-secondary" type="button" disabled={count === 0} onClick={clearSelection}>Limpar seleção</button>
  </>;
}
