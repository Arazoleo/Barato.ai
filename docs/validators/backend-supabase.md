# Validador — Persistência do onboarding no Supabase

Recurso correspondente: `docs/resources/backend-supabase.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Projeto compila | `npm run typecheck` sai com código 0 |
| 2 | Build passa | `npm run build` sai com código 0 |
| 3 | Sem imports/variáveis/locais não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 4 | Service key não vaza para o cliente | `grep -r "SERVICE_ROLE" src/features` não retorna nada; uso restrito a `src/lib/supabase/server.ts` |
| 5 | `.env.example` versionado | Arquivo existe; `.env.local` continua ignorado pelo git |
| 6 | Rotas existem | `src/app/api/onboarding/route.ts` exporta `POST`; `src/app/api/cnpj/[cnpj]/route.ts` exporta `GET` |

## Critérios funcionais (teste manual / via API)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Concluir onboarding de fornecedor (CNPJ novo e ATIVA) | `201`; nova linha em `suppliers` |
| 2 | Concluir onboarding de restaurante (CNPJ novo e ATIVA) | `201`; nova linha em `restaurants` |
| 3 | CNPJ já cadastrado | `409` com mensagem "Este CNPJ já está cadastrado." |
| 4 | CNPJ inexistente ou não ATIVA | `422`; mensagem de situação; campo liberado para recomeçar |
| 5 | Campo inválido (ex: e-mail, UF, número) | `400` com erro por campo |
| 6 | Endereço editado no card com UF/número inválido | Card bloqueia o "Confirmar" com erro no campo |
| 7 | Concluir com sucesso | Tela "Concluído"; botão "Voltar ao início" leva à tela inicial sem alterar o registro salvo |

## Rastreabilidade

Cada coluna gravada corresponde a um `id` de pergunta descrito na seção
"Mapeamento respostas → tabelas" do documento de recurso.
