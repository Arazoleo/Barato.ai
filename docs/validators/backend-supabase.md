# Validador — Persistência do onboarding no Supabase

Recurso correspondente: `docs/resources/backend-supabase.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Projeto compila | `npm run typecheck` sai com código 0 |
| 2 | Build passa | `npm run build` sai com código 0 |
| 3 | Sem imports/variáveis/locais não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 4 | Service key não vaza para o cliente | `grep -r "SERVICE_ROLE" src/features` não retorna nada; uso restrito a `src/lib/supabase/server.ts` |
| 5 | `.env.example` versionado | Arquivo existe; `.env` continua ignorado pelo git |
| 6 | Rotas existem | `src/app/api/onboarding/route.ts` exporta `POST`; `src/app/api/cnpj/[cnpj]/route.ts` e `src/app/api/email/[email]/route.ts` exportam `GET` |

## Critérios funcionais (teste manual / via API)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Concluir onboarding de fornecedor (CNPJ novo e ATIVA) | `201`; nova linha em `suppliers` |
| 2 | Concluir onboarding de restaurante (CNPJ novo e ATIVA) | `201`; nova linha em `restaurants` |
| 3 | CNPJ já cadastrado | `409` com mensagem "Este CNPJ já está cadastrado." |
| 4 | CNPJ inexistente, não ATIVA ou falha na consulta | `422`/erro; mensagem de situação; o cadastro **não** reinicia: as respostas anteriores são mantidas. O card de erro mostra só o botão "Tentar novamente", que volta à pergunta do CNPJ e reabre o campo (a consulta é refeita ao enviar o novo valor) |
| 4b | CNPJ já cadastrado na tabela do tipo | `GET /api/cnpj/{cnpj}?tipo=...` responde `409 { reason: "duplicado" }`; no chat, mesmo tratamento do 4 (mensagem "Este CNPJ já está cadastrado." e "Tentar novamente") |
| 4c | E-mail já em uso (cadastro ou conta) | `GET /api/email/{email}` responde `409`; no chat, a pergunta do e-mail reabre com a mensagem e o fluxo não avança. E-mail livre → `200 { disponivel: true }` |
| 5 | Campo inválido (ex: e-mail, UF, número) | `400` com erro por campo |
| 6 | Endereço editado no card com UF/número inválido | Card bloqueia o "Confirmar" com erro no campo |
| 7 | Concluir com sucesso | Tela "Concluído"; botão "Voltar ao início" leva à tela inicial sem alterar o registro salvo |

## Rastreabilidade

Cada coluna gravada corresponde a um `id` de pergunta descrito na seção
"Mapeamento respostas → tabelas" do documento de recurso.
