import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // `backend` e `frontend` são projetos separados, com tooling próprio — o
    // frontend usa oxlint, o backend não tem regras de React. Lintá-los com a
    // configuração do Next produz erros das regras erradas, e o ruído faz o
    // `npm run lint` da raiz deixar de ser um sinal.
    "backend/**",
    "frontend/**",
  ]),
]);

export default eslintConfig;
