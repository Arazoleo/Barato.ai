# Dívida técnica — candidatos

Registro de candidatos a remoção/refatoração (regra 9 do SOP). Nada aqui é removido
sem aprovação do responsável técnico e atualização da documentação correspondente.

| Campo | Valor |
| :--- | :--- |
| RN | Ana Beatriz Ribeiro Garcia |
| RT | Ana Beatriz Ribeiro Garcia |
| Repositórios afetados | `Barato.ai` |
| Status | em acompanhamento |

## Itens

| # | Item | Evidência | Situação |
| :--- | :--- | :--- | :--- |
| 1 | Mensagem de erro genérica em falha de gravação não-tratada | `src/app/api/onboarding/route.ts` retorna `500 "Falha ao gravar o cadastro."` para qualquer erro do Supabase fora do `23505`. | Candidato: mapear mais códigos (ex: violação de enum) para mensagens específicas. |
| 2 | `horario_inicio`/`horario_fim` como `text` | `supabase/migrations/0001_init.sql`: horários gravados como texto "HH:MM". | Candidato: avaliar `time` nativo do Postgres se houver necessidade de ordenação/consulta por horário. |
| 3 | `complemento` sem limpeza de espaços no banco | Vem da BrasilAPI/edição do usuário como texto livre. | Observação: baixo impacto; revisitar se gerar inconsistência. |
| 4 | Dependência `@supabase/ssr` sem uso | Declarada em `dependencies` no `package.json`, mas nenhum arquivo a importa (busca e `knip`, 03/12/2026). | Candidato: remover se não houver uso planejado. Recurso: `backend-supabase.md`. |
| 5 | `export` usado só no próprio arquivo | Segundo o `knip` (03/12/2026): `isAnswered` (`src/features/onboarding/lib/flow.ts`), `UFS` (`lib/validators.ts`), `CnpjStatus` e `SubmitStatus` (`hooks/useOnboardingFlow.ts`), `FetchCnpjResult` (`lib/fetchCnpj.ts`), `SubmitResult` (`lib/submitOnboarding.ts`), `CnpjEndereco`, `CnpjInfo` e `CnpjLookupResult` (`src/features/onboarding/lib/cnpj/service.ts`). | Candidato: tirar o `export`, como já foi feito com `SupplierRow`/`RestaurantRow`. |
| 6 | Limpeza do CNPJ repetida | `replace(/[^a-zA-Z0-9]/g, "")` aparece em `src/features/onboarding/lib/cnpj/service.ts`, `src/features/onboarding/lib/fetchCnpj.ts` e `fieldFormats.ts` (`maskCnpj`). | Candidato: extrair uma função em `validators.ts`, ao lado de `onlyDigits`. |
| 7 | Lista de UFs em dois lugares | Em `src/features/onboarding`, `UFS` (`lib/validators.ts`) e `ufsPorRegiao` (`config/onboardingFlow.ts`) repetem as 27 siglas. | Observação: baixo impacto (a lista quase não muda); derivar uma da outra se alguma mudar. |
| 8 | `if` sem chaves | Contraria o code style do `AGENTS.md`. Em `src/features/onboarding`: `lib/flow.ts`, `lib/fieldFormats.ts`, `hooks/useOnboardingFlow.ts`, `components/chat/Composer.tsx` e `components/OnboardingExperience.tsx`. | Candidato: acrescentar as chaves, sem mudar o comportamento. |

Itens 4 a 8 registrados em 03/12/2026 na branch `feat/integracao-wpp`.

## Itens resolvidos nesta fase (apenas histórico)

- Removida consulta de CNPJ direta no front (`cnpjLookup.ts`) — substituída por `/api/cnpj`.
- Removidos `isValidCnpj`, `isValidUf` (recriado quando necessário), `isValidCep`, `UFS` quando ficaram sem uso; depois `isValidUf`/`UFS` foram reintroduzidos para validação de endereço.
- Removidos `OnboardingInput` (tipo não usado) e os `export` desnecessários de `SupplierRow`/`RestaurantRow`.
- Removida a tabela `addresses` e o conceito de filiais (fora de escopo).
- Removido `src/lib/supabase/admin.ts`, da integração com WhatsApp. Duplicava o `getSupabaseServer()` de `src/lib/supabase/server.ts` e criava o cliente ao carregar o módulo, o que fazia o `npm run build` falhar sem as variáveis do Supabase. A integração passou a usar `getSupabaseServer()` e `SUPABASE_URL` (registrado em 02/12/2026, resolvido em 03/12/2026; recurso `whatsapp-integracao.md`, seção "Mudança: cliente do Supabase compartilhado").
- `onlyDigits` duplicada em `src/lib/cnpjLookup.ts` e `src/lib/fieldFormats.ts`: resolvida pelo merge da `feat/integracao-banco-dados`, que deixou uma só definição em `src/features/onboarding/lib/validators.ts` (registrado em 02/12/2026, resolvido em 03/12/2026).
- Removidos os campos de tipo sem uso `instance` (`EvolutionWebhookBody`, em `src/app/api/webhooks/evolution/route.ts`) e `fileName` (`MediaContent`, em `src/lib/whatsapp/handle-message.ts`), na revisão para o merge na `develop` (03/12/2026). O evento completo continua salvo em `whatsapp_messages.payload`.
