import React from "react";

export function BudgetRuleForm({ categories }: { categories: { id: string; name: string }[] }) {
  return (
    <form className="card grid gap-4 md:grid-cols-4" aria-labelledby="budget-rule-heading">
      <h2 className="md:col-span-4 text-lg font-bold" id="budget-rule-heading">Nova Regra de Orçamento Recorrente</h2>
      <div>
        <label className="text-sm font-bold" htmlFor="budget-category">Categoria</label>
        <select className="input" id="budget-category" name="categoryId" required>
          <option value="">Selecione...</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="budget-fixed">Valor Fixo (R$)</label>
        <input className="input" id="budget-fixed" name="fixedAmount" type="number" step="0.01" min="0.01" placeholder="Ex: 350,00" />
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="budget-percentage">Ou Percentual (%)</label>
        <input className="input" id="budget-percentage" name="percentage" type="number" step="0.01" min="0.01" max="100" placeholder="Ex: 20" />
      </div>
      <div className="flex items-end">
        <button type="submit" className="btn btn-primary w-full">Salvar regra</button>
      </div>
    </form>
  );
}
