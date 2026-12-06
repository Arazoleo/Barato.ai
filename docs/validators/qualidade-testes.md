# Validador — Qualidade: testes automatizados e CI

Recurso correspondente: `docs/resources/qualidade-testes.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Testes passam | `npm test` sai com código 0 |
| 2 | Projeto compila | `npm run typecheck` sai com código 0 |
| 3 | Sem imports/variáveis não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 4 | Build passa sem variáveis de ambiente | `npm run build` sai com código 0 sem `.env` nem `.env.local` |
| 5 | Código existente intocado | `git diff --stat origin/develop -- src` lista apenas arquivos `*.test.ts` e `src/test/fixtures.ts` |
| 6 | Só uma dependência nova | `git diff origin/develop -- package.json` adiciona apenas `vitest` (devDependencies) e o script `test` |
| 7 | Cobertura do escopo | Existe ao menos um `*.test.ts` para cada módulo P1 e P2 da tabela de cobertura |
| 8 | Validators existentes continuam passando | Critérios que não dependem de banco: 1–6 de `docs/validators/backend-supabase.md`; 1–4 e 15 de `docs/validators/whatsapp-integracao.md` |
| 9 | Nenhum segredo no CI | `grep -n "secrets\." .github/workflows/ci.yml` não retorna nada |
| 10 | Mudança TD-24: cobertura dos cinco módulos P3 | Existe um `*.test.ts` para cada módulo P3, e `npm run test:coverage` não lista nenhum deles na tabela de arquivos abaixo de 100% |
| 11 | Mudança TD-24: código existente intocado | `git diff --stat origin/develop -- src` lista apenas arquivos `*.test.ts` novos; `package.json` sem alteração |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Abrir um PR para `develop` | Workflow **CI** executa e fica verde |
| 2 | Quebrar de propósito uma asserção (ex.: trocar `201` por `200` no teste da rota) e dar push | Workflow fica vermelho, apontando o teste |
| 3 | Desfazer a quebra | Workflow volta a ficar verde |

## Rastreabilidade

Cada linha da tabela "Cobertura" do documento de recurso corresponde a um arquivo
`*.test.ts`; cada `describe` nomeia o módulo testado.
