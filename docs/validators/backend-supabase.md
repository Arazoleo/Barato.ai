# Validador — Persistência do onboarding no Supabase

Recurso correspondente: `docs/resources/backend-supabase.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Projeto compila | `npm run typecheck` sai com código 0 |
| 2 | Build passa | `npm run build` sai com código 0 |
| 3 | Sem imports/variáveis não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 4 | Service key não vaza para o cliente | `grep -r "SERVICE_ROLE" src/features` não retorna nada; uso restrito a `src/lib/supabase/server.ts` e `src/app/api/onboarding/route.ts` |
| 5 | `.env.example` versionado | Arquivo existe; `.env.local` continua ignorado pelo git |
| 6 | Rota existe | `src/app/api/onboarding/route.ts` exporta `POST` |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Concluir onboarding de fornecedor | Nova linha em `suppliers` com os campos mapeados |
| 2 | Concluir onboarding de restaurante | Nova linha em `restaurants` com os campos mapeados |
| 3 | Fornecedor com filiais (`temFiliais = sim`) | Linhas correspondentes em `addresses` (`owner_type = supplier`) |
| 4 | CNPJ preenche cep e numero | Campos `cep` e `numero` chegam preenchidos ao banco após aceitar o CNPJ |
| 5 | Falha de rede na conclusão | Mensagem de erro ao usuário; nenhum dado parcial gravado |

## Rastreabilidade

Cada coluna gravada corresponde a um `id` de pergunta descrito na seção
"Mapeamento respostas → tabelas" do documento de recurso.
