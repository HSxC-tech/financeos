import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { createCreditCardService, CreditCardServiceError } from "@/lib/application/credit-cards/credit-card-service";
import { AccountType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { InstallmentPurchaseForm } from "@/components/credit-cards/installment-purchase-form";

export const dynamic = "force-dynamic";

const accountService = createAccountService();
const creditCardService = createCreditCardService();

async function createPurchaseAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    const accountId = String(formData.get("accountId") || "");
    const description = String(formData.get("description") || "");
    const amount = Number(formData.get("amount"));
    const installments = Math.max(1, parseInt(String(formData.get("installments") || "1"), 10));

    // Garante que o cartão possui um perfil de ciclo configurado
    const existingProfile = await prisma.creditCardProfile.findUnique({
      where: { accountId },
    });
    if (!existingProfile) {
      await creditCardService.configureProfile({
        actorUserId: userId,
        accountId,
        closingDay: 25,
        dueDay: 5,
        limit: 10000,
      });
    }

    await creditCardService.createPurchase({
      actorUserId: userId,
      accountId,
      date: new Date(),
      description,
      amount,
      installments,
    });

    revalidatePath("/credit-cards");
    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof CreditCardServiceError) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Não foi possível registrar a compra no cartão." };
  }
}

export default async function CreditCardsPage() {
  const userId = await requireCurrentUserId();
  const accounts = await accountService.list(userId);
  const cardAccounts = accounts.filter((a) => a.type === AccountType.CREDIT_CARD);

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.creditCards} />
      <InstallmentPurchaseForm cards={cardAccounts} onCreatePurchaseAction={createPurchaseAction} />

      <section className="grid gap-3" aria-labelledby="cards-heading">
        <h2 className="text-xl font-black" id="cards-heading">Cartões de crédito cadastrados</h2>
        {cardAccounts.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum cartão de crédito cadastrado em Contas.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {cardAccounts.map((card) => (
              <article key={card.id} className="card flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">{card.name}</h3>
                  <p className="text-xs text-slate-500">Moeda: {card.currency}</p>
                </div>
                <span className="badge badge-secondary">Cartão de Crédito</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
