import assert from "node:assert/strict";
import test from "node:test";
import { pageContent } from "@/lib/content/pt-BR/pages";

test("page content provides a title, description and help for primary flows", () => {
  for (const key of ["dashboard", "projection", "transactions", "accounts", "categories", "imports", "ai"] as const) {
    assert.ok(pageContent[key].title.length > 0);
    assert.ok(pageContent[key].description.length > 0);
    assert.ok(pageContent[key].help.length > 0);
  }
});
