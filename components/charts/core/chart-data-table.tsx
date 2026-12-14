import { ChartTableColumn } from "./chart-types";

interface ChartDataTableProps<T> {
  columns: ChartTableColumn<T>[];
  data: T[];
  caption?: string;
}

export function ChartDataTable<T>({ columns, data, caption = "Tabela de dados" }: ChartDataTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <caption className="mb-3 text-left text-sm font-semibold text-slate-700">{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={String(col.key)} className="px-4 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-600">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {data.map((row, idx) => (
            <tr key={idx} className="hover:bg-slate-50">
              {columns.map((col) => (
                <td key={String(col.key)} className="px-4 py-3 text-sm text-slate-700">
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
