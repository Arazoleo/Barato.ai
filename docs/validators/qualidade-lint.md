# Validador — Qualidade: lint (análise estática)

Recurso correspondente: `docs/resources/qualidade-lint.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Lint passa | `npm run lint` sai com código 0 (avisos permitidos, erros não) |
| 2 | Regras do `AGENTS.md` configuradas | `eslint.config.mjs` contém `curly` e `@typescript-eslint/no-unused-vars` com `"^_"` |
| 3 | Regra pega a violação | Arquivo temporário com `if (x) return;` gera aviso ou erro de `curly` em `npx eslint <arquivo>` |
| 4 | Código existente intocado | `git diff --stat origin/develop -- src` não lista nada |
| 5 | Só as dependências previstas | `git diff origin/develop -- package.json` adiciona apenas `eslint`, `eslint-config-next`, `@eslint/eslintrc` (devDependencies) e o script `lint` |
| 6 | CI roda o lint | `grep -n "npm run lint" .github/workflows/ci.yml` retorna o passo |
| 7 | Nada quebrou | `npm test`, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` e `npm run build` saem com código 0 |
| 8 | Violações registradas | Cada regra em `warn` por causa do código existente tem item no `tech-debt.md` com contagem e dono |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Abrir o PR para `develop` | Workflow **CI** executa o passo de lint e fica verde |
| 2 | No log do passo de lint | Avisos do código existente aparecem, sem falhar o job |

## Rastreabilidade

Cada linha da tabela "Regras do `AGENTS.md`" do documento de recurso corresponde a uma regra
em `eslint.config.mjs`.

## Mudança: TD-08 corrigido e `curly` como `error`

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 9 | Nenhuma violação | `npm run lint` sai com código 0 e sem avisos (`0 problems`) |
| 10 | `curly` bloqueia | `eslint.config.mjs` tem `curly: ["error", "all"]`; arquivo temporário com `if (x) return;` gera **erro** em `npx eslint <arquivo>` |
| 11 | Só chaves adicionadas | `git diff --stat origin/develop -- src` lista apenas os 5 arquivos da tabela; no diff, cada uma das 18 linhas removidas `if (...) instrução;` volta como `if (...) {`, a mesma instrução na linha seguinte e `}`, sem outra linha alterada |
| 12 | Nada quebrou | `npm run test:coverage`, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` e `npm run build` saem com código 0 |
