import { AIClassifyInput } from "../ai-gateway";
import { AIClassification, aiClassificationSchema } from "../schemas";

export async function ollamaClassifyTransaction(input: AIClassifyInput): Promise<AIClassification> {
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL || "gemma3";

  const prompt = `Classifique a transação financeira abaixo. Responda APENAS JSON válido.

Transação:
${JSON.stringify(input, null, 2)}

Schema esperado:
{
  "type": "INCOME|EXPENSE|TRANSFER|INVESTMENT|REDEMPTION|GOAL_CONTRIBUTION|REFUND|ADJUSTMENT",
  "categoryName": "string opcional",
  "subcategoryName": "string opcional",
  "confidence": 0.0,
  "needsReview": true,
  "explanation": "string curta"
}`;

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) throw new Error(`Ollama error: ${response.status}`);

  const data = await response.json();
  const content = data.message?.content || "{}";
  const jsonText = content.match(/\{[\s\S]*\}/)?.[0] || "{}";
  return aiClassificationSchema.parse(JSON.parse(jsonText));
}
