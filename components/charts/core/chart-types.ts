export type ChartMoneyDatum = {
  id: string;
  label: string;
  value: number;
  color?: string;
};

export type ChartTableColumn<T> = {
  key: keyof T | string;
  header: string;
  render: (row: T) => React.ReactNode;
};
