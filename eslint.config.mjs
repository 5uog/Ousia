/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */
import js from "@eslint/js";
import globals from "globals";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import stylistic from "@stylistic/eslint-plugin";

const sharedRules = {
  "no-unused-vars": [
    "error",
    { argsIgnorePattern: "^_", caughtErrors: "none", ignoreRestSiblings: true }
  ],
  eqeqeq: ["error", "always"],
  "no-var": "error",
  "prefer-const": "error",
  "no-debugger": "error",
  "no-eval": "error",
  "no-new-func": "error"
};

export default [
  {
    ignores: ["node_modules/**", "dist/**", "runtime-data/**", "tooling/exporter/output/**", "build-artifacts/**", "engine/target/**", "quality-gate-logs/**", "local-data/**", "market-data/**", "backups/**"]
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    ...js.configs.recommended,
    languageOptions: { ecmaVersion: "latest", globals: globals.nodeBuiltin },
    rules: { ...js.configs.recommended.rules, ...sharedRules }
  },
  {
    files: ["src/**/*.{ts,tsx}", "vite.config.ts"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaFeatures: { jsx: true }
      },
      globals: globals.nodeBuiltin
    },
    plugins: { "@typescript-eslint": tsPlugin },
    rules: { ...js.configs.recommended.rules, ...tsPlugin.configs.recommended.rules, ...sharedRules, "no-undef": "off", "no-unused-vars": "off", "@typescript-eslint/no-unused-vars": sharedRules["no-unused-vars"] }
  },
  {
    files: ["src/ui/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser }
  },
  {
    files: ["**/*.cjs", "tooling/messages/**/*.js"],
    languageOptions: { sourceType: "commonjs", globals: globals.node }
  },
  {
    files: ["**/*.{js,mjs,cjs}", "src/**/*.{ts,tsx}", "vite.config.ts"],
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/indent": [
        "error",
        2,
        { SwitchCase: 1 }
      ],
      "@stylistic/quotes": [
        "error",
        "double",
        { avoidEscape: true }
      ],
      "@stylistic/semi": ["error", "always"],
      "@stylistic/brace-style": [
        "error",
        "1tbs",
        { allowSingleLine: false }
      ],
      "@stylistic/comma-dangle": [
        "error",
        { arrays: "never", objects: "never", imports: "never", exports: "never", functions: "never", enums: "never", generics: "ignore", tuples: "never" }
      ],
      "@stylistic/no-multiple-empty-lines": [
        "error",
        { max: 1, maxEOF: 0, maxBOF: 0 }
      ],
      "@stylistic/space-before-blocks": ["error", "always"],
      "@stylistic/block-spacing": ["error", "always"],
      "@stylistic/keyword-spacing": [
        "error",
        { before: true, after: true }
      ],
      "@stylistic/space-infix-ops": "error",
      "@stylistic/arrow-spacing": [
        "error",
        { before: true, after: true }
      ],
      "@stylistic/comma-spacing": [
        "error",
        { before: false, after: true }
      ],
      "@stylistic/key-spacing": [
        "error",
        { beforeColon: false, afterColon: true }
      ],
      "@stylistic/object-curly-spacing": ["error", "always"],
      "@stylistic/array-bracket-spacing": ["error", "never"],
      "@stylistic/space-in-parens": ["error", "never"],
      "@stylistic/space-before-function-paren": [
        "error",
        { anonymous: "always", named: "never", asyncArrow: "always" }
      ],
      "@stylistic/type-annotation-spacing": "error",
      "@stylistic/jsx-quotes": ["error", "prefer-double"],
      "@stylistic/jsx-tag-spacing": [
        "error",
        { beforeSelfClosing: "always", afterOpening: "never", beforeClosing: "never", closingSlash: "never" }
      ],
      "@stylistic/no-trailing-spaces": "error",
      "@stylistic/eol-last": ["error", "always"]
    }
  }
];
