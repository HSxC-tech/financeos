import { toMoneyDecimal, type MoneyInput } from "@/lib/finance/canonical-money";

/** Balances are signed money, unlike transaction magnitudes with IN/OUT directions. */
export function sumProjectionAccountBalances(accounts: readonly { currentBalance: MoneyInput }[]): number {
  return accounts.reduce((total, account) => {
    const decimalCents = toMoneyDecimal(account.currentBalance).mul(100);
    const cents = Number(decimalCents.toFixed(0));
    if (!decimalCents.isFinite() || !Number.isSafeInteger(cents)) {
      throw new Error("Saldo da conta excedeu a faixa segura de centavos.");
    }
    const next = total + cents;
    if (!Number.isSafeInteger(next)) {
      throw new Error("Saldo projetado excedeu a faixa segura de centavos.");
    }
    return next;
  }, 0);
}
