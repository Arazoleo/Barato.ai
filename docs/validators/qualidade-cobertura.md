# Validador — Qualidade: métricas de cobertura de testes

Recurso correspondente: `docs/resources/qualidade-cobertura.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Cobertura é medida e a meta é cumprida | `npm run test:coverage` sai com código 0 e imprime o resumo (Statements, Branches, Functions, Lines) |
| 2 | Meta de 100% configurada | `vitest.config.mts` tem `thresholds` com `{ 100: true }` para `"src/features/cotacoes/lib/**"` e para `contraproposta.ts`/`aplicarAceites.ts` de `src/features/negociacao/lib` |
| 3 | Meta barra regressão | `npx vitest run --coverage src/features/extracao` (sem os testes de cotações) sai com código 1 e mensagem `does not meet "src/features/cotacoes/lib/**" threshold` |
| 4 | Nenhuma dependência nova | `git diff origin/develop -- package.json` adiciona apenas o script `test:coverage` |
| 5 | Código existente intocado | `git diff --stat origin/develop -- src` não lista nada |
| 6 | CI mede cobertura | `grep -n "npm run test:coverage" .github/workflows/ci.yml` retorna o passo |
| 7 | Nada quebrou | `npm test`, `npm run lint`, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` e `npm run build` saem com código 0 |
| 8 | Relatório não é versionado | `git check-ignore coverage/` confirma que a pasta é ignorada |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Abrir o PR para `develop` | O passo "Testes e cobertura" fica verde e mostra a tabela e o resumo no log |

## Rastreabilidade

A tabela "Meta obrigatória" do documento de recurso corresponde ao bloco `thresholds` de
`vitest.config.mts`. Este validador torna automáticos o critério 3 de
`docs/validators/cotacoes.md` e o critério 2 de `docs/validators/negociacao.md`.
