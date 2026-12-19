import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // react-hook-form watch() / TanStack Table are intentional; the Compiler just skips memoizing those
    // components (no runtime effect), so the advisory is noise.
    rules: { "react-hooks/incompatible-library": "off" },
  },
  {
    // `_`-prefixed names are intentionally unused (interface-conforming args, destructure-to-omit).
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Proto-generated files (DO NOT EDIT)
    "src/types/generated/**",
    // Playwright E2E specs — @playwright/test not yet installed.
    // See e2e/cost-calc/README.md for activation steps.
    "e2e/**",
  ]),
]);

export default eslintConfig;
