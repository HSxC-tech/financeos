import { AIClassification } from "./schemas";
import { mockClassifyTransaction } from "./providers/mock-provider";
import { ollamaClassifyTransaction } from "./providers/ollama-provider";

type Provider = "mock" | "openai" | "gemini" | "ollama";

export type AIClassifyInput = {
  description: string;
  amount: number;
  date: string;
  accountName?: string;
  categories: string[];
};

export async function classifyTransactionWithAI(input: AIClassifyInput): Promise<AIClassification> {
  const provider = (process.env.AI_PROVIDER || "mock") as Provider;

  if (provider === "ollama") return ollamaClassifyTransaction(input);

  // OpenAI/Gemini placeholders. Implement after MVP when API keys and cost policy are defined.
  return mockClassifyTransaction(input);
}
