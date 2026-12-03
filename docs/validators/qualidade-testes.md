# Validador — Qualidade: testes automatizados e CI

Recurso correspondente: `docs/resources/qualidade-testes.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Testes passam | `npm test` sai com código 0 |
| 2 | Projeto compila | `npm run typecheck` sai com código 0 |
| 3 | Sem imports/variáveis não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 4 | Build passa sem segredos reais | `SUPABASE_URL=http://localhost SUPABASE_SERVICE_ROLE_KEY=dummy npm run build` sai com código 0 |
| 5 | Código existente intocado | `git diff --stat origin/feat/integracao-banco-dados -- src` lista apenas arquivos `*.test.ts` |
| 6 | Só uma dependência nova | `git diff origin/feat/integracao-banco-dados -- package.json` adiciona apenas `vitest` (devDependencies) e o script `test` |
| 7 | Cobertura do escopo | Existe ao menos um `*.test.ts` para cada módulo P1 e P2 da tabela de cobertura |
| 8 | Validator do backend continua passando | Critérios automáticos 1–6 de `docs/validators/backend-supabase.md` |
| 9 | Nenhum segredo no CI | `grep -nE "SERVICE_ROLE_KEY: [^d]" .github/workflows/ci.yml` não retorna nada (só o valor `dummy`) |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Abrir um PR para `develop` | Workflow **CI** executa e fica verde |
| 2 | Quebrar de propósito uma asserção (ex.: trocar `201` por `200` no teste da rota) e dar push | Workflow fica vermelho, apontando o teste |
| 3 | Desfazer a quebra | Workflow volta a ficar verde |

## Rastreabilidade

Cada linha da tabela "Cobertura" do documento de recurso corresponde a um arquivo
`*.test.ts`; cada `describe` nomeia o módulo testado.
