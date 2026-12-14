export type DebtPaymentInput = {
  paymentCents: number;
  feeCents: number;
  penaltyCents: number;
  interestCents: number;
  principalDueCents: number;
};

export type AllocatedDebtPayment = {
  feeCents: number;
  penaltyCents: number;
  interestCents: number;
  principalCents: number;
  unappliedCents: number;
};

export function allocateDebtPayment(input: DebtPaymentInput): AllocatedDebtPayment {
  if (input.paymentCents <= 0) {
    throw new Error("O valor de pagamento deve ser positivo.");
  }

  let remainingPayment = input.paymentCents;

  const feePaid = Math.min(remainingPayment, Math.max(0, input.feeCents));
  remainingPayment -= feePaid;

  const penaltyPaid = Math.min(remainingPayment, Math.max(0, input.penaltyCents));
  remainingPayment -= penaltyPaid;

  const interestPaid = Math.min(remainingPayment, Math.max(0, input.interestCents));
  remainingPayment -= interestPaid;

  const principalPaid = Math.min(remainingPayment, Math.max(0, input.principalDueCents));
  remainingPayment -= principalPaid;

  return {
    feeCents: feePaid,
    penaltyCents: penaltyPaid,
    interestCents: interestPaid,
    principalCents: principalPaid,
    unappliedCents: remainingPayment,
  };
}
