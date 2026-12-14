import type { Metadata } from "next";
import { Button, IconButton, Input, Select, StatusPill, Field } from "@/components/elements/primitives";
import {
  MoneyValue,
  DeltaBadge,
  StatCard,
  CategoryBadge,
  SectionHeader,
  Specimen,
} from "@/components/elements/finance";
import {
  FilterBar,
  PeriodSelector,
  TransactionGroup,
  DistributionList,
  CategoryRow,
  Pagination,
  ChartCard,
  type MockTransaction,
} from "@/components/elements/data";
import {
  ColorPicker,
  CategoryPicker,
  AccountPicker,
  TransactionEditor,
  CategoryEditor,
  CATEGORY_COLORS,
} from "@/components/elements/forms";
import {
  ImportStepper,
  ImportSummary,
  ImportPreview,
  UploadDrop,
} from "@/components/elements/import-preview";
import { EmptyState, ErrorState, SkeletonRows, ConfirmDialog } from "@/components/elements/states";
import { Search } from "lucide-react";

export const metadata: Metadata = {
  title: "Elementos — FinanceOS",
  description: "Catálogo de pré-elementos do design system FinanceOS.",
};

const CATEGORIES = [
  { name: "Mercado", color: "#16a34a" },
  { name: "Alimentação", color: "#f97316" },
  { name: "Transporte", color: "#3b82f6" },
  { name: "Assinaturas", color: "#a855f7" },
  { name: "Salário", color: "#14b8a6" },
];

const ACCOUNTS = ["Inter", "Nubank", "Carteira"];

const TODAY: MockTransaction[] = [
  { id: "t1", name: "Uber", description: "Corrida para UnB", category: "Transporte", color: "#3b82f6", cents: -2490 },
  { id: "t2", name: "Carrefour", category: "Mercado", color: "#16a34a", cents: -18230 },
  { id: "t3", name: "Salário", category: "Salário", color: "#14b8a6", cents: 320000 },
];

const YESTERDAY: MockTransaction[] = [
  { id: "t4", name: "Netflix", category: "Assinaturas", color: "#a855f7", cents: -3990 },
  { id: "t5", name: "Padaria", category: "Alimentação", color: "#f97316", cents: -1850 },
];

const DISTRIBUTION = [
  { name: "Alimentação", color: "#f97316", cents: 82000 },
  { name: "Mercado", color: "#16a34a", cents: 59000 },
  { name: "Transporte", color: "#3b82f6", cents: 36000 },
  { name: "Assinaturas", color: "#a855f7", cents: 18000 },
];

const IMPORT_ROWS = [
  { id: "i1", date: "12/08", name: "Uber", category: "Transporte", cents: -2490 },
  { id: "i2", date: "12/08", name: "Carrefour", category: "Mercado", cents: -18230 },
  { id: "i3", date: "10/08", name: "Netflix", category: "Assinaturas", cents: -3990 },
  { id: "i4", date: "09/08", name: "PIX 84******21", category: "Alimentação", cents: -5600, needsReview: true },
];

const NEUTRALS = [
  { name: "Background", hex: "#fafafa", cls: "bg-neutral-50" },
  { name: "Surface", hex: "#ffffff", cls: "bg-white border border-neutral-200" },
  { name: "Border", hex: "#e5e5e5", cls: "bg-neutral-200" },
  { name: "Texto primário", hex: "#171717", cls: "bg-neutral-900" },
  { name: "Texto secundário", hex: "#737373", cls: "bg-neutral-500" },
];

const SEMANTICS = [
  { name: "Receita / positivo", hex: "#059669", cls: "bg-emerald-600" },
  { name: "Despesa / negativo", hex: "#dc2626", cls: "bg-red-600" },
  { name: "Alerta", hex: "#d97706", cls: "bg-amber-600" },
  { name: "Ação / seleção", hex: "#2563eb", cls: "bg-blue-600" },
  { name: "Neutro", hex: "#737373", cls: "bg-neutral-500" },
];

const SPACING = [4, 8, 12, 16, 24, 32];

export default function ElementsPage() {
  return (
    <div className="grid gap-12 pb-16">
      <header className="grid gap-1 border-b border-neutral-200 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Elementos</h1>
        <p className="max-w-2xl text-sm text-neutral-500">
          Catálogo de pré-elementos do design system FinanceOS. Informação → hierarquia → ação →
          detalhe. Tudo aqui usa dados fictícios.
        </p>
      </header>

      {/* TOKENS */}
      <section className="grid gap-6">
        <SectionHeader
          title="Tokens"
          description="Base neutra; cores fortes apenas como semântica ou indicador de categoria."
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <Specimen label="Neutros">
            {NEUTRALS.map((c) => (
              <div key={c.name} className="grid w-28 gap-1.5">
                <span className={`h-10 rounded-md ${c.cls}`} />
                <span className="text-[11px] text-neutral-500">{c.name}</span>
                <code className="text-[11px] tabular-nums text-neutral-400">{c.hex}</code>
              </div>
            ))}
          </Specimen>
          <Specimen label="Semânticos">
            {SEMANTICS.map((c) => (
              <div key={c.name} className="grid w-28 gap-1.5">
                <span className={`h-10 rounded-md ${c.cls}`} />
                <span className="text-[11px] text-neutral-500">{c.name}</span>
                <code className="text-[11px] tabular-nums text-neutral-400">{c.hex}</code>
              </div>
            ))}
          </Specimen>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Specimen label="Escala de espaçamento">
            {SPACING.map((s) => (
              <div key={s} className="flex items-center gap-2">
                <span className="h-3 rounded-sm bg-neutral-900" style={{ width: s }} />
                <code className="text-[11px] tabular-nums text-neutral-400">{s}</code>
              </div>
            ))}
          </Specimen>
          <Specimen label="Tipografia">
            <div className="grid gap-1.5">
              <span className="text-2xl font-semibold tracking-tight">Título de página · 24–28</span>
              <span className="text-base font-semibold">Título de seção · 16–18</span>
              <span className="text-sm">Texto principal · 14</span>
              <span className="text-xs text-neutral-500">Informação auxiliar · 12–13</span>
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
                Rótulo · 11 uppercase
              </span>
            </div>
          </Specimen>
        </div>
      </section>

      {/* PRIMITIVOS */}
      <section className="grid gap-6">
        <SectionHeader title="Primitivos" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Specimen label="Botões">
            <Button>Primário</Button>
            <Button variant="secondary">Secundário</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Perigo</Button>
          </Specimen>
          <Specimen label="Estados de botão">
            <Button size="sm">Compacto</Button>
            <Button loading>Carregando</Button>
            <Button disabled>Desabilitado</Button>
          </Specimen>
          <Specimen label="IconButton">
            <IconButton label="Buscar">
              <Search className="size-4" />
            </IconButton>
          </Specimen>
          <Specimen label="Input">
            <div className="w-56 grid gap-2">
              <Input placeholder="Placeholder" />
              <Input defaultValue="Com valor" />
              <Input defaultValue="Desabilitado" disabled />
            </div>
          </Specimen>
          <Specimen label="Select">
            <div className="w-56">
              <Select defaultValue="Transporte">
                <option>Transporte</option>
                <option>Mercado</option>
              </Select>
            </div>
          </Specimen>
          <Specimen label="StatusPill">
            <StatusPill tone="positive">Receita</StatusPill>
            <StatusPill tone="negative">Despesa</StatusPill>
            <StatusPill tone="warning">Revisar</StatusPill>
            <StatusPill tone="accent">Selecionado</StatusPill>
            <StatusPill>Neutro</StatusPill>
          </Specimen>
          <Specimen label="Campo com rótulo">
            <div className="w-56">
              <Field label="Nome" hint="Como aparece no extrato">
                <Input placeholder="Ex.: Uber" />
              </Field>
            </div>
          </Specimen>
        </div>
      </section>

      {/* FINANCEIROS */}
      <section className="grid gap-6">
        <SectionHeader
          title="Financeiros"
          description="Números sempre tabulares e alinhados à direita; sinal e cor carregam o significado."
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Specimen label="MoneyValue — alinhamento">
            <div className="grid gap-1 rounded-lg border border-neutral-200 bg-white px-4 py-3">
              <MoneyValue cents={128320} tone="plain" size="lg" />
              <MoneyValue cents={18240} tone="plain" size="lg" />
              <MoneyValue cents={3990} tone="plain" size="lg" />
            </div>
          </Specimen>
          <Specimen label="MoneyValue — sinal">
            <div className="grid gap-1">
              <MoneyValue cents={320000} sign />
              <MoneyValue cents={-2490} sign />
              <MoneyValue cents={0} sign />
            </div>
          </Specimen>
          <Specimen label="DeltaBadge">
            <DeltaBadge percent={3.2} />
            <DeltaBadge percent={8} />
            <DeltaBadge percent={-4} />
          </Specimen>
          <Specimen label="CategoryBadge">
            {CATEGORIES.slice(0, 4).map((c) => (
              <CategoryBadge key={c.name} name={c.name} color={c.color} />
            ))}
          </Specimen>
        </div>
        <Specimen label="StatCard — primeira faixa do dashboard">
          <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Saldo total" cents={842000} delta={3.2} />
            <StatCard label="Receitas" cents={412000} delta={8} />
            <StatCard label="Despesas" cents={-293000} delta={-4} />
            <StatCard label="Resultado" cents={119000} tone="auto" delta={1.8} />
          </div>
        </Specimen>
      </section>

      {/* NAVEGAÇÃO E FILTROS */}
      <section className="grid gap-6">
        <SectionHeader title="Navegação e filtros" />
        <Specimen label="PeriodSelector">
          <PeriodSelector />
        </Specimen>
        <Specimen label="FilterBar — transações">
          <div className="w-full">
            <FilterBar />
          </div>
        </Specimen>
        <Specimen label="Pagination">
          <Pagination />
        </Specimen>
      </section>

      {/* DADOS */}
      <section className="grid gap-6">
        <SectionHeader
          title="Dados"
          description="Alta densidade; linha clica e expande o editor sem sair da lista."
        />
        <Specimen label="TransactionGroup — clique na linha para expandir">
          <div className="grid w-full gap-4">
            <TransactionGroup day="Hoje" items={TODAY} />
            <TransactionGroup day="Ontem" items={YESTERDAY} />
          </div>
        </Specimen>
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="Fluxo financeiro" question="Quanto entrou, saiu e sobrou por mês?">
            <svg viewBox="0 0 320 120" className="w-full" role="img" aria-label="Exemplo de fluxo financeiro">
              {[20, 50, 80, 110].map((y) => (
                <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="#e5e5e5" strokeWidth="1" />
              ))}
              <polyline
                points="0,70 53,60 106,64 160,48 213,52 266,40 320,36"
                fill="none"
                stroke="#059669"
                strokeWidth="2"
              />
              <polyline
                points="0,90 53,84 106,88 160,78 213,82 266,74 320,72"
                fill="none"
                stroke="#dc2626"
                strokeWidth="2"
              />
              <polyline
                points="0,100 53,96 106,98 160,92 213,94 266,90 320,88"
                fill="none"
                stroke="#171717"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            </svg>
            <div className="flex gap-4 text-xs text-neutral-500">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-emerald-600" /> Receitas</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-red-600" /> Despesas</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-neutral-900" /> Saldo</span>
            </div>
          </ChartCard>
          <ChartCard title="Gastos por categoria" question="Onde estou gastando?">
            <DistributionList items={DISTRIBUTION} />
          </ChartCard>
        </div>
        <Specimen label="CategoryRow — lista de categorias">
          <div className="w-full divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white">
            <CategoryRow name="Mercado" color="#16a34a" count={38} cents={128320} />
            <CategoryRow name="Alimentação" color="#f97316" count={26} cents={74200} />
            <CategoryRow name="Transporte" color="#3b82f6" count={17} cents={39380} />
            <CategoryRow name="Assinaturas" color="#a855f7" count={8} cents={22600} />
          </div>
        </Specimen>
      </section>

      {/* FORMULÁRIOS */}
      <section className="grid gap-6">
        <SectionHeader
          title="Formulários"
          description="Tipo existe, mas fica atrás de “Mais opções”. HEX fica atrás de “Cor personalizada”."
        />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <TransactionEditor categories={CATEGORIES} accounts={ACCOUNTS} />
          <CategoryEditor />
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Specimen label="CategoryPicker">
            <div className="w-56">
              <CategoryPicker categories={CATEGORIES} initial="Transporte" />
            </div>
          </Specimen>
          <Specimen label="AccountPicker">
            <div className="w-56">
              <AccountPicker accounts={ACCOUNTS} />
            </div>
          </Specimen>
        </div>
        <Specimen label="ColorPicker — paleta de categoria">
          <div className="w-full max-w-md rounded-lg border border-neutral-200 bg-white p-4">
            <ColorPicker initial={CATEGORY_COLORS[0]} />
          </div>
        </Specimen>
      </section>

      {/* IMPORTAÇÃO */}
      <section className="grid gap-6">
        <SectionHeader
          title="Importação"
          description="Etapa de revisão, não upload. A automação aparece no resumo."
        />
        <Specimen label="Stepper">
          <ImportStepper current={2} />
        </Specimen>
        <Specimen label="Upload">
          <div className="w-full max-w-md">
            <UploadDrop><button type="button" className="button-secondary">Escolher arquivo</button></UploadDrop>
          </div>
        </Specimen>
        <Specimen label="Resumo da automação">
          <div className="w-full">
            <ImportSummary total={27} categorized={21} needsReview={6} />
          </div>
        </Specimen>
        <Specimen label="ImportPreview — linhas selecionáveis, categorizáveis e removíveis">
          <div className="w-full">
            <ImportPreview rows={IMPORT_ROWS} />
          </div>
        </Specimen>
      </section>

      {/* ESTADOS */}
      <section className="grid gap-6">
        <SectionHeader title="Estados" description="Vazio, erro e carregando com contexto e ação." />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Specimen label="EmptyState">
            <div className="w-full">
              <EmptyState />
            </div>
          </Specimen>
          <Specimen label="ErrorState">
            <div className="w-full">
              <ErrorState />
            </div>
          </Specimen>
          <Specimen label="Loading — skeleton">
            <div className="w-full">
              <SkeletonRows rows={3} />
            </div>
          </Specimen>
          <Specimen label="ConfirmDialog">
            <ConfirmDialog />
          </Specimen>
        </div>
      </section>
    </div>
  );
}
