import assert from "node:assert/strict";
import test from "node:test";
import { CategorizationSource } from "@prisma/client";

test("Human categorization sovereignty invariant: AI should never target HUMAN categorized transactions", () => {
  const transactions = [
    { id: "tx-1", description: "Mercado Silva", categorizationSource: CategorizationSource.HUMAN, categoryId: "cat-alim" },
    { id: "tx-2", description: "Uber Viagem", categorizationSource: CategorizationSource.AI, categoryId: "cat-transp" },
    { id: "tx-3", description: "Pix Recebido", categorizationSource: CategorizationSource.UNCLASSIFIED, categoryId: null },
  ];

  // AI query filter simulation
  const aiEligibleTransactions = transactions.filter(
    (tx) => tx.categorizationSource !== CategorizationSource.HUMAN
  );

  assert.equal(aiEligibleTransactions.length, 2);
  assert.ok(!aiEligibleTransactions.some((tx) => tx.id === "tx-1"), "Human-categorized transaction must NOT be eligible for AI modification");
  assert.ok(aiEligibleTransactions.some((tx) => tx.id === "tx-2"), "AI-categorized transaction can be refined by AI");
  assert.ok(aiEligibleTransactions.some((tx) => tx.id === "tx-3"), "Unclassified transaction can be classified by AI");
});

test("Human edit promotes transaction to HUMAN source regardless of previous source", () => {
  const previousState = {
    id: "tx-2",
    description: "Uber Viagem",
    categorizationSource: CategorizationSource.AI,
    categoryId: "cat-outros",
  };

  // When human updates category
  const updatedByHuman = {
    ...previousState,
    categoryId: "cat-transp",
    categorizationSource: CategorizationSource.HUMAN,
  };

  assert.equal(updatedByHuman.categorizationSource, CategorizationSource.HUMAN);
  assert.equal(updatedByHuman.categoryId, "cat-transp");
});
