"use client";

import { useState, useTransition } from "react";
import { CategoryKind } from "@prisma/client";
import { categoryKindLabel } from "@/lib/content/pt-BR/finance";
import { CategoryBadge } from "@/components/elements/finance";
import { CategoryColorField } from "@/components/categories/category-color-field";
import { Button } from "@/components/elements/primitives";
import { Check, AlertCircle } from "lucide-react";

export type CategoryData = {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string | null;
  icon: string | null;
  isActive: boolean;
};

type Props = {
  category: CategoryData;
  onRenameAction: (formData: FormData) => Promise<{ success: boolean; error?: string; updated?: { name: string; color: string | null; icon: string | null } }>;
  onArchiveAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  onSaveExpenseProfileAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  onArchived?: (id: string) => void;
};

export function CategoryItemCard({
  category: initialCategory,
  onRenameAction,
  onArchiveAction,
  onSaveExpenseProfileAction,
  onArchived,
}: Props) {
  const [category, setCategory] = useState(initialCategory);
  const [isArchived, setIsArchived] = useState(!initialCategory.isActive);

  const [isRenaming, startRenaming] = useTransition();
  const [isArchiving, startArchiving] = useTransition();
  const [isSavingProfile, startSavingProfile] = useTransition();

  const [renameFeedback, setRenameFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [profileFeedback, setProfileFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (isArchived) {
    return null;
  }

  const handleRename = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setRenameFeedback(null);
    const formData = new FormData(e.currentTarget);

    startRenaming(async () => {
      const result = await onRenameAction(formData);
      if (result.success && result.updated) {
        setCategory((prev) => ({
          ...prev,
          name: result.updated!.name,
          color: result.updated!.color,
          icon: result.updated!.icon,
        }));
        setRenameFeedback({ type: "success", message: "Categoria atualizada com sucesso." });
        setTimeout(() => setRenameFeedback(null), 3000);
      } else {
        setRenameFeedback({ type: "error", message: result.error || "Erro ao salvar" });
      }
    });
  };

  const handleArchive = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startArchiving(async () => {
      const result = await onArchiveAction(formData);
      if (result.success) {
        setIsArchived(true);
        onArchived?.(category.id);
      } else {
        setRenameFeedback({ type: "error", message: result.error || "Erro ao arquivar" });
      }
    });
  };

  const handleSaveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileFeedback(null);
    const formData = new FormData(e.currentTarget);

    startSavingProfile(async () => {
      const result = await onSaveExpenseProfileAction(formData);
      if (result.success) {
        setProfileFeedback({ type: "success", message: "Perfil salvo" });
        setTimeout(() => setProfileFeedback(null), 3000);
      } else {
        setProfileFeedback({ type: "error", message: result.error || "Erro ao salvar perfil" });
      }
    });
  };

  return (
    <article className="card grid gap-4 md:grid-cols-[1fr_auto]" key={category.id}>
      <div>
        <h3 className="font-black">
          <CategoryBadge name={category.name} color={category.color || "#cbd5e1"} />
        </h3>
        <p className="text-sm text-slate-500">
          {categoryKindLabel(category.kind)}
          {category.icon ? ` · ${category.icon}` : ""}
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <form onSubmit={handleRename} className="grid gap-2 sm:grid-cols-3 items-center">
          <input name="categoryId" type="hidden" value={category.id} />
          <label className="sr-only" htmlFor={`category-rename-${category.id}`}>
            Novo nome de {category.name}
          </label>
          <input
            className="input min-w-0"
            id={`category-rename-${category.id}`}
            name="name"
            defaultValue={category.name}
            maxLength={80}
            required
            disabled={isRenaming}
          />
          <CategoryColorField name="color" label="Cor" initial={category.color || undefined} />
          <div className="flex items-center gap-1">
            <input
              className="input min-w-0 flex-1"
              aria-label={`Icone de ${category.name}`}
              name="icon"
              defaultValue={category.icon || ""}
              maxLength={40}
              disabled={isRenaming}
            />
            <Button
              type="submit"
              size="sm"
              loading={isRenaming}
              disabled={isRenaming}
              className="shrink-0"
            >
              {isRenaming ? "Salvando..." : "Salvar"}
            </Button>
          </div>
          {renameFeedback && (
            <div role="status" aria-live="polite" className="col-span-full flex items-center gap-1 text-xs">
              {renameFeedback.type === "success" ? (
                <span className="flex items-center gap-1 text-emerald-600">
                  <Check className="size-3.5" /> {renameFeedback.message}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-red-600">
                  <AlertCircle className="size-3.5" /> {renameFeedback.message}
                </span>
              )}
            </div>
          )}
        </form>

        <form onSubmit={handleArchive} className="flex justify-end items-center">
          <input name="categoryId" type="hidden" value={category.id} />
          <input name="archived" type="hidden" value="true" />
          <Button
            type="submit"
            variant="danger"
            size="sm"
            loading={isArchiving}
            disabled={isArchiving}
          >
            {isArchiving ? "Arquivando..." : "Arquivar"}
          </Button>
        </form>

        {category.kind === CategoryKind.EXPENSE && (
          <form
            onSubmit={handleSaveProfile}
            className="col-span-full border-t border-slate-100 pt-3 flex flex-wrap items-center gap-3 text-xs"
          >
            <input name="categoryId" type="hidden" value={category.id} />
            <span className="font-semibold text-slate-700">Perfil:</span>
            <select
              name="necessity"
              className="input py-1 text-xs"
              defaultValue="UNCLASSIFIED"
              aria-label="Essencialidade"
              disabled={isSavingProfile}
            >
              <option value="UNCLASSIFIED">Essencialidade (Não definida)</option>
              <option value="ESSENTIAL">Essencial</option>
              <option value="DISCRETIONARY">Discricionário</option>
            </select>
            <select
              name="variability"
              className="input py-1 text-xs"
              defaultValue="UNCLASSIFIED"
              aria-label="Variabilidade"
              disabled={isSavingProfile}
            >
              <option value="UNCLASSIFIED">Variabilidade (Não definida)</option>
              <option value="FIXED">Fixo</option>
              <option value="VARIABLE">Variável</option>
            </select>
            <label className="flex items-center gap-1 text-slate-600">
              <input type="checkbox" name="financialCharge" value="true" disabled={isSavingProfile} />
              Encargo financeiro
            </label>
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              loading={isSavingProfile}
              disabled={isSavingProfile}
            >
              {isSavingProfile ? "Salvando perfil..." : "Salvar perfil"}
            </Button>
            {profileFeedback && (
              <span
                className={`flex items-center gap-1 text-xs ${
                  profileFeedback.type === "success" ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {profileFeedback.type === "success" ? <Check className="size-3.5" /> : <AlertCircle className="size-3.5" />}
                {profileFeedback.message}
              </span>
            )}
          </form>
        )}
      </div>
    </article>
  );
}
