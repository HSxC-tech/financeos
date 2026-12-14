import assert from "node:assert/strict";
import test from "node:test";
import { calculatePagination, paginationSchema } from "@/lib/finance/pagination";

test("calculatePagination returns correct total pages", () => {
  const result = calculatePagination(100, 1, 20);
  assert.equal(result.totalPages, 5);
  assert.equal(result.page, 1);
  assert.equal(result.pageSize, 20);
});

test("calculatePagination handles uneven division", () => {
  const result = calculatePagination(45, 1, 20);
  assert.equal(result.totalPages, 3);
});

test("calculatePagination caps page at totalPages", () => {
  const result = calculatePagination(20, 10, 20);
  assert.equal(result.page, 1);
  assert.equal(result.totalPages, 1);
});

test("calculatePagination handles zero total", () => {
  const result = calculatePagination(0, 5, 100);
  assert.equal(result.total, 0);
  assert.equal(result.totalPages, 1);
  assert.equal(result.page, 1);
});

test("calculatePagination handles exact multiple", () => {
  const result = calculatePagination(200, 1, 100);
  assert.equal(result.totalPages, 2);
  assert.equal(result.page, 1);
});

test("paginationSchema accepts only the supported page sizes and falls back safely", () => {
  assert.equal(paginationSchema.parse({ page: "2", pageSize: "50" }).pageSize, 50);
  assert.deepEqual(paginationSchema.parse({ page: "invalid", pageSize: "7" }), { page: 1, pageSize: 20 });
});
