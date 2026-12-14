import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

const eslintConfig = [
  {
    ignores: [".next/**", ".next-e2e/**", ".next-audit/**", "playwright-report/**", "test-results/**", "node_modules/**", ".local/**", "coverage/**", "next-env.d.ts", ".ci-artifacts-e2e/**"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

export default eslintConfig;
