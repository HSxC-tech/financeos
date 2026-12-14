"use server";

import { requireCurrentUserId } from "@/lib/auth/current-user";
import {
  calculatePurchaseForecastScenarios,
  type PurchaseForecastSnapshot,
} from "@/lib/application/planning/purchase-simulation";

export async function simulateProjectionPurchase(
  snapshot: PurchaseForecastSnapshot,
  purchase: {
  totalAmount: string;
  installments: number;
  firstMonth: string;
  },
) {
  await requireCurrentUserId();
  return calculatePurchaseForecastScenarios(snapshot, purchase);
}
