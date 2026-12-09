import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" lança erro fora do runtime do Next; nos testes usa a versão vazia do pacote.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/test/**"],
      reporter: ["text", "text-summary"],
      thresholds: {
        // Custo Real é o core business: 100% exigido pelo docs/best-practices.md (seção 4).
        "src/features/cotacoes/lib/**": { 100: true },
        // Decisões da negociação: 100% exigido por docs/validators/negociacao.md e recusa.md (critério 2).
        "src/features/negociacao/lib/{contraproposta,aplicarAceites,pedidoDoDono}.ts": { 100: true },
      },
    },
  },
});
