# Débito técnico — candidatos

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `feat/qualidade-testes` |
| sql_path | — |
| Status | rascunho |

Registro da regra 9 do `AGENTS.md`: itens candidatos a remoção, refatoração ou correção,
com a evidência encontrada. **Nada aqui é corrigido sem aprovação do dono indicado** e a
respectiva atualização do documento de recurso.

Levantamento inicial: 2026-12-03, sobre as branches `main`, `front`, `develop`,
`feat/integracao-banco-dados` (`0572580`) e `feat/integracao-wpp` (`f5d7d20`).

## Status possíveis

`candidato` · `aprovado` · `em andamento` · `resolvido` · `descartado`

## Itens

| # | Item | Evidência | Branch | Dono provável | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TD-01 | `.gitignore` não ignora `.env` | Só há `.env*.local`. Um `.env` com `SUPABASE_SERVICE_ROLE_KEY` entraria num `git add .`. Proposta: `.env*` + `!.env*.example` (testado: ignora `.env`, `.env.local`, `.env.evolution`; mantém os `.example`) | banco-dados | Ana | candidato |
| TD-02 | Conflito de `.gitignore` entre banco-dados e wpp pode desproteger `.env.evolution` | `git merge-tree` acusa conflito em `.gitignore`, `.env.example`, `package.json`, `package-lock.json`. Se prevalecer a versão da banco-dados, `.env` e `.env.evolution` deixam de ser ignorados | banco-dados × wpp | Ana + Miguel | candidato |
| TD-03 | Build da wpp falha sem variáveis de ambiente | `next build` → `Error: supabaseUrl is required.` em `/api/webhooks/evolution`. `src/lib/supabase/admin.ts` cria o cliente no import (eager) | wpp | Miguel | candidato |
| TD-04 | Cliente Supabase duplicado | `src/lib/supabase/server.ts` (banco-dados, lazy, `SUPABASE_URL`) e `src/lib/supabase/admin.ts` (wpp, eager, `NEXT_PUBLIC_SUPABASE_URL`). Mesma responsabilidade, nomes de variável diferentes. Unificar no `server.ts` resolve TD-03 | banco-dados + wpp | Ana + Miguel | candidato |
| TD-05 | Migration `0001_init.sql` é destrutiva | Começa com `drop table if exists suppliers cascade` / `restaurants`. Reexecutar apaga todos os cadastros | banco-dados | Ana | candidato |
| TD-06 | Convenções de migration divergentes | `0001_init.sql` (sequencial, RLS desligado) × `20261126000000_whatsapp_messages.sql` (timestamp, RLS ligado) | banco-dados × wpp | Ana + Miguel | candidato |
| TD-07 | wpp criada a partir do commit inicial vazio | `git merge-base` de `feat/integracao-wpp` é `e4eea03`; não contém front nem docs; nome do pacote diverge (`barato-ai` × `grupo-barato-onboarding`) | wpp | Miguel | candidato |
| TD-08 | `backend-supabase.md` não reflete o código | Doc descreve `cep`+`numero`, tabela `addresses`, `temFiliais`/`enderecosFiliais`, `horarios_recebimento`, contrato só com `400`/`500` e `Branch: main`. Código usa `logradouro/bairro/municipio/uf`, `horario_inicio/fim`, sem `addresses`/filiais, e responde também `422`/`502`. Critério manual 4 do validator está desatualizado | banco-dados | Ana | candidato |
| TD-09 | README corrompido em `front`/`develop` | Texto duplicado + comandos de terminal + caminho local `/Users/ana_garcia/...`, origem em `b0a44e2`, propagado pelo merge `62a6de2`. Corrigido apenas na banco-dados (`91da8fd`) | develop | Ana | candidato |
| TD-10 | README desatualizado | Seção "Front-end" lista `src/config/`, `src/lib/cnpjLookup.ts`, `components/chat/` (estrutura antiga) e diz que o back-end está "em definição". Tabela de responsáveis ainda atribui testes à Larissa | banco-dados | Pedro (após confirmação do grupo) | candidato |
| TD-11 | `docs/validators` é um arquivo vazio na `main` | `git ls-tree main` mostra `docs/validators` como blob, não diretório | main | Pedro | candidato |
| TD-12 | `AGENTS.md` com placeholders e sem code style | Tabela de code style aponta para `[REPOSITORIO_BACKEND]` / `[REPOSITORIO_FRONTEND]`; os arquivos `.agents/*code-style.md` não existem | todas | Grupo | candidato |
| TD-13 | `homescreen.md` vazio | Arquivo de 1 linha em branco em todas as branches | todas | Grupo | candidato |
| TD-14 | Git Flow incompleto | `best-pratices.md` não define promoção `develop → main`, `release/`/`hotfix/`, estratégia de merge; prefixo `feature/` documentado × `feat/` usado | todas | Grupo | candidato |
| TD-15 | `if` sem chaves (viola `AGENTS.md`) | 17 ocorrências em `fieldFormats.ts`, `flow.ts`, `useOnboardingFlow.ts`, `OnboardingExperience.tsx`, `Composer.tsx` | banco-dados | Ana | candidato |
| TD-16 | Regex de horário duplicada | `/^([01]\d|2[0-3]):[0-5]\d$/` em `fieldFormats.ts:62` e `onboardingSchema.ts:45`. Candidata a `isValidHorario` em `validators.ts` | banco-dados | Ana | candidato |
| TD-17 | CNPJ gravado sem normalização | `route.ts` valida com `lookupCnpj` (normaliza) mas grava `str(answers, "cnpj")` cru. O mesmo CNPJ com e sem máscara passa pela constraint `unique` | banco-dados | Ana | candidato |
| TD-18 | CNPJ duplicado retorna `500` genérico | Violação de `unique` em `cnpj` cai em "Falha ao gravar o cadastro." (500); candidato a `409` com mensagem clara | banco-dados | Ana | candidato |
| TD-19 | Sem lint | Nenhuma configuração de ESLint nem script `lint` | todas | Pedro | candidato |
