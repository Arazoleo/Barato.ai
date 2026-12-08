# Validador — Qualidade: vulnerabilidades em dependências

Recurso correspondente: `docs/resources/qualidade-dependencias.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Sem vulnerabilidades | `npm audit` imprime `found 0 vulnerabilities` |
| 2 | Next usa o `postcss` corrigido | `npm ls postcss` mostra `next@15.5.x overridden` com `postcss@8.5.34 deduped` |
| 3 | Versão principal do Next mantida | `npm ls next` mostra `next@15.5.x` |
| 4 | Só o `overrides` mudou | `git diff origin/develop -- package.json` adiciona apenas o bloco `overrides` |
| 5 | Instalação limpa funciona | `npm ci` sai com código 0 |
| 6 | Nada quebrou | `npm run test:coverage`, `npm run lint`, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` e `npm run build` saem com código 0 |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | `npm run dev` e abrir a tela inicial | Estilos do Tailwind aplicados como antes (cores, fontes, espaçamentos) |
| 2 | Abrir o PR para `develop` | Workflow **CI** verde |
