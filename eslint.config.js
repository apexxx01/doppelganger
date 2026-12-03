// @ts-check
import tseslint from "typescript-eslint";
import reactPlugin from "eslint-plugin-react";
import reactHooksPlugin from "eslint-plugin-react-hooks";

/** @type {import("eslint").Linter.Config[]} */
export default [
  // --- Global ignores ---
  {
    ignores: ["node_modules/**", "dist/**", "coverage/**"],
  },

  // --- TypeScript strict (type-checked) for all source files ---
  ...tseslint.config({
    extends: tseslint.configs.strictTypeChecked,
    files: ["src/**/*.{ts,tsx}", "power/**/*.ts"],
    languageOptions: {
      parserOptions: {
        project: "./tsconfig.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
  }),

  // --- React + React Hooks recommended rules for src ---
  {
    files: ["src/**/*.{ts,tsx}"],
    ...reactPlugin.configs.flat.recommended,
    settings: { react: { version: "detect" } },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooksPlugin,
    },
    rules: reactHooksPlugin.configs["recommended-latest"].rules,
  },

  // --- React JSX transform: no need to import React in scope ---
  {
    files: ["src/**/*.{ts,tsx}"],
    ...reactPlugin.configs.flat["jsx-runtime"],
  },

  // --- Tests: fixtures may assert presence and build jsdom documents directly ---
  {
    files: ["src/**/*.test.{ts,tsx}", "power/**/*.ts"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },

  // --- src/core: ban DOM globals; pass them as parameters instead ---
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "window",
          message:
            "Pass DOM globals as parameters in src/core/ — do not reference window directly.",
        },
        {
          name: "document",
          message:
            "Pass DOM globals as parameters in src/core/ — do not reference document directly.",
        },
        {
          name: "navigator",
          message:
            "Pass DOM globals as parameters in src/core/ — do not reference navigator directly.",
        },
        {
          name: "location",
          message:
            "Pass DOM globals as parameters in src/core/ — do not reference location directly.",
        },
      ],
    },
  },
  {
    files: ["src/core/**/*.test.ts"],
    rules: { "no-restricted-globals": "off" },
  },
];
