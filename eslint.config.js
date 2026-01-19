import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

export default defineConfig([
  // Base recommended rules
  js.configs.recommended,

  // Project overrides
  {
    files: ["**/*.{js,mjs,cjs}"],
    ignores: ["node_modules/**", "dist/**", "build/**", "coverage/**"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node, // enables process, __dirname, etc.
        // ...globals.browser, // add only if you also lint browser code
      },
    },
    rules: {
      // custom rules here
    },
  },
]);
