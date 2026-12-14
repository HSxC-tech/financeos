import assert from "node:assert/strict";
import test from "node:test";
import { createCategorySchema, renameCategorySchema } from "@/lib/validators/category.schema";

test("category schemas validate kind and optional presentation fields", () => {
  const input = createCategorySchema.parse({ name: " Mercado ", kind: "EXPENSE", color: "#12abEF", icon: "cart" });
  assert.equal(input.name, "Mercado");
  assert.throws(() => createCategorySchema.parse({ name: "Mercado", kind: "INVALID", color: "red" }));
});

test("category rename cannot change kind", () => {
  assert.deepEqual(renameCategorySchema.parse({ name: "Casa", color: null, icon: null }), { name: "Casa", color: null, icon: null });
  assert.throws(() => renameCategorySchema.parse({ name: "Casa", kind: "INCOME" }));
});
