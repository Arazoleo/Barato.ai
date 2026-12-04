# Débitos técnicos e candidatos a remoção

Registro da regra 9 do `AGENTS.md`. Nenhum item é removido ou refatorado sem aprovação
do responsável técnico e atualização do recurso correspondente.

| # | Item | Status | Evidência | Proposta |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `src/lib/supabase/admin.ts` | resolvido | Duplicava o cliente `getSupabaseServer()` de `src/lib/supabase/server.ts`, da branch `feat/integracao-banco-dados`. O `admin.ts` criava o cliente ao carregar o módulo, e por isso `npm run build` falhava quando `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` não estavam definidas. | Resolvido em 03/12/2026, no merge da branch da Ana: a integração passou a usar `getSupabaseServer()` e `SUPABASE_URL`, e o `admin.ts` saiu. Recurso: `whatsapp-integracao.md`, seção "Mudança: cliente do Supabase compartilhado". |
| 2 | `onlyDigits` em `src/lib/cnpjLookup.ts` e `src/lib/fieldFormats.ts` | resolvido | A mesma função estava definida nos dois arquivos da develop. | Resolvido em 03/12/2026 pelo merge da branch `feat/integracao-banco-dados`: só sobra a definição de `src/features/onboarding/lib/validators.ts`. |
| 3 | Dependência `@supabase/ssr` no `package.json` da branch `feat/integracao-banco-dados` | candidato | Está declarada nas dependências, mas nenhum arquivo de `src` a importa (busca de 03/12/2026). | Remover a dependência se a Ana confirmar que não há uso planejado. Recurso: `backend-supabase.md`. |

Itens 1 e 2 registrados em 02/12/2026 e resolvidos em 03/12/2026; item 3 registrado em 03/12/2026.
