import { ExpenseNecessity, ExpenseVariability } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createCategoryService } from "@/lib/application/categories/category-service";
import { categoryKindLabel } from "@/lib/content/pt-BR/finance";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { EmptyState } from "@/components/layout/empty-state";
import { emptyStateContent } from "@/lib/content/pt-BR/empty-states";
import { archiveCategorySchema, createCategorySchema, renameCategorySchema } from "@/lib/validators/category.schema";
import { CategoryBadge } from "@/components/elements/finance";
import { CategoryItemCard } from "@/components/categories/category-item-card";
import { CreateCategoryForm } from "@/components/categories/create-category-form";

export const dynamic = "force-dynamic";

const categoryService = createCategoryService();

function optionalField(formData: FormData, key: string) {
  return String(formData.get(key) || "").trim() || null;
}

async function createCategoryAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const input = createCategorySchema.parse({
      name: formData.get("name"),
      kind: formData.get("kind"),
      color: optionalField(formData, "color"),
      icon: optionalField(formData, "icon"),
    });
    await categoryService.create({ userId, ...input });
    revalidatePath("/categories");
    return { success: true };
  } catch {
    return { success: false, error: "Dados inválidos. Revise os campos da categoria." };
  }
}

async function renameCategoryAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const input = renameCategorySchema.parse({
      name: formData.get("name"),
      color: optionalField(formData, "color"),
      icon: optionalField(formData, "icon"),
    });
    const updated = await categoryService.rename({ userId, categoryId: String(formData.get("categoryId") || ""), ...input });
    revalidatePath("/categories");
    return {
      success: true,
      updated: {
        name: updated.name,
        color: updated.color,
        icon: updated.icon,
      },
    };
  } catch {
    return { success: false, error: "Não foi possível atualizar a categoria." };
  }
}

async function archiveCategoryAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    archiveCategorySchema.parse({ archived: formData.get("archived") === "true" });
    await categoryService.archive({ userId, categoryId: String(formData.get("categoryId") || "") });
    revalidatePath("/categories");
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível arquivar a categoria." };
  }
}

async function saveExpenseProfileAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const categoryId = String(formData.get("categoryId") || "");
    const necessity = String(formData.get("necessity") || "UNCLASSIFIED") as ExpenseNecessity;
    const variability = String(formData.get("variability") || "UNCLASSIFIED") as ExpenseVariability;
    const financialCharge = formData.get("financialCharge") === "true";

    const { createExpenseProfileService } = await import("@/lib/application/expense-profile/expense-profile-service");
    const profileService = createExpenseProfileService();
    await profileService.upsertProfile({
      scope: { userId },
      categoryId,
      necessity,
      variability,
      financialCharge,
    });
    revalidatePath("/categories");
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível salvar o perfil de despesa." };
  }
}

export default async function CategoriesPage() {
  const userId = await requireCurrentUserId();
  const categories = await categoryService.list(userId);
  const activeCategories = categories.filter((category) => category.isActive);
  const archivedCategories = categories.filter((category) => !category.isActive);

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.categories} />

      <CreateCategoryForm onCreateAction={createCategoryAction} />

      <section className="grid gap-3" aria-labelledby="active-categories-heading">
        <h2 className="text-xl font-black" id="active-categories-heading">Categorias ativas</h2>
        {activeCategories.length === 0 && <EmptyState {...emptyStateContent.categories} />}
        {activeCategories.map((category) => (
          <CategoryItemCard
            key={category.id}
            category={category}
            onRenameAction={renameCategoryAction}
            onArchiveAction={archiveCategoryAction}
            onSaveExpenseProfileAction={saveExpenseProfileAction}
          />
        ))}
      </section>

      <section className="grid gap-3" aria-labelledby="archived-categories-heading">
        <h2 className="text-xl font-black" id="archived-categories-heading">Categorias arquivadas</h2>
        {archivedCategories.length === 0 && <p className="text-sm text-slate-500">Nenhuma categoria arquivada.</p>}
        {archivedCategories.map((category) => (
          <div className="card text-sm text-slate-600 flex items-center gap-2" key={category.id}>
            <CategoryBadge name={category.name} color={category.color || "#cbd5e1"} />
            <span className="text-neutral-500">· {categoryKindLabel(category.kind)}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
