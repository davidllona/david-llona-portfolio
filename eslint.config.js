import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";

export default [
 { ignores: ["dist", ".vercel", 'folio-2025-main', 'capturas', 'Porfolio_3D_David_Llona'] },
 {
  ...js.configs.recommended,
  files: ["**/*.{js,jsx}"],
 },
 {
  files: ["**/*.{js,jsx}"],
  languageOptions: {
   ecmaVersion: "latest",
   sourceType: "module",
   globals: globals.browser,
   parserOptions: { ecmaFeatures: { jsx: true } },
  },
  plugins: {
   "react-hooks": reactHooks,
   "react-refresh": reactRefresh,
  },
  rules: {
   ...reactHooks.configs.recommended.rules,
   "no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]" }],
   "no-empty": ["error", { allowEmptyCatch: true }],
   "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
  },
 },
 {
  files: ["*.config.js"],
  languageOptions: { globals: globals.node },
 },
];
