import { AIClassifyInput } from "../ai-gateway";
import { AIClassification } from "../schemas";

export async function mockClassifyTransaction(input: AIClassifyInput): Promise<AIClassification> {
  const text = input.description.toUpperCase();

  if (text.includes("IFOOD")) {
    return { type: "EXPENSE", categoryName: "Alimentação", subcategoryName: "Delivery", confidence: 0.98, needsReview: false, explanation: "Mock: IFOOD detectado." };
  }

  if (text.includes("UBER")) {
    return { type: "EXPENSE", categoryName: "Transporte", confidence: 0.96, needsReview: false, explanation: "Mock: UBER detectado." };
  }

  if (text.includes("TESOURO") || text.includes("MXRF")) {
    return { type: "INVESTMENT", categoryName: "Investimentos", confidence: 0.96, needsReview: false, explanation: "Mock: investimento detectado." };
  }

  return {
    type: input.amount >= 0 ? "INCOME" : "EXPENSE",
    categoryName: undefined,
    confidence: 0.45,
    needsReview: true,
    explanation: "Mock: baixa confiança, revisão necessária.",
  };
}
