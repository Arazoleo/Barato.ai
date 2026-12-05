# Qualidade: testes automatizados e CI

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `feat/qualidade-testes` (sincronizada com `develop`) |
| sql_path | — |
| Status | implementado |

## Objetivo

Criar a base de qualidade do projeto: testes unitários automatizados do onboarding e da
integração com WhatsApp, e um
pipeline de CI que verifica cada push e PR. Atende ao `docs/best-practices.md` (seção 4) e
torna verificáveis, sem intervenção manual, os critérios automáticos de `docs/validators/`.

## Escopo

### 1. Test runner

- **Vitest** como `devDependency` (sem outras dependências novas).
- Script `"test": "vitest run"` no `package.json`.
- `vitest.config.mts` mínimo (extensão `.mts` porque o projeto não é ESM), apenas com:
  - alias `@/` → `src/` (o mesmo do `tsconfig.json`);
  - stub do pacote `server-only`, que lança erro fora do runtime do Next.
- Testes ficam ao lado do código testado, com sufixo `.test.ts`.
- Respostas completas de fornecedor e restaurante, usadas por vários testes, ficam em
  `src/test/fixtures.ts` (evita repetir os mesmos dados em cada arquivo).
- **Nenhum arquivo de código existente é alterado** para viabilizar os testes.

### 2. Cobertura — o que será testado

Os testes verificam o **comportamento atual do código** (proteção contra regressão). Onde o
código diverge da documentação ou tem defeito conhecido, a divergência fica registrada em
`tech-debt.md` e não é "corrigida" pelo teste (ex.: TD-10 é documentado por um teste que
registra o comportamento atual).

| Prioridade | Módulo | Casos principais |
| :--- | :--- | :--- |
| P1 | `features/onboarding/lib/validators.ts` | e-mail válido/inválido; telefone com 10 e 11 dígitos e curto; UF válida, minúscula e inexistente; número `"1000"`, `"1000-A"`, `"S/N"`, `"SN"`, vazio, só letras |
| P1 | `features/onboarding/lib/fieldFormats.ts` | `validateInput`: obrigatório × opcional; cada formato (`text`, `email`, `phone`, `time`, `integer` com `min`/`max`); máscaras de telefone e CNPJ em entrada parcial e completa |
| P1 | `features/onboarding/lib/flow.ts` | perguntas visíveis por tipo de conta (`when`); `getNextCursor` → primeira pendente ou `REVIEW_CURSOR`; string vazia conta como respondida; `formatAnswer` com rótulos de opção e "Sem complemento"; `getCurrentStepId` |
| P1 | `features/onboarding/lib/mapToDb.ts` | fornecedor e restaurante completos → linha esperada; `sim`/`nao` → boolean; `pedidoMinimo` numérico, vazio e inválido → `number`/`null`; `regioesAtende` como lista de UFs; seleção única vira lista; opcionais vazios → `null`; `trim` |
| P1 | `features/onboarding/lib/onboardingSchema.ts` | payload válido de cada tipo; `tipoConta` inválido; campo obrigatório ausente gera erro no caminho certo; listas vazias; `regioesAtende` com UF inválida; horário inválido; `restricaoCaminhoes = sim` sem detalhe |
| P2 | `features/onboarding/lib/cnpj/service.ts` (com `fetch` simulado) | CNPJ ativo → dados e endereço montados; `404`/`400` → `inexistente`; situação ≠ ATIVA → `inativa`; erro de rede e `5xx` → `api`; normalização da máscara na URL |
| P2 | `app/api/onboarding/route.ts` (Supabase e `lookupCnpj` simulados) | JSON inválido → `400`; schema inválido → `400` com `errors`; CNPJ inexistente/inativo → `422`; BrasilAPI fora → `502`; CNPJ já cadastrado (`23505`) → `409`; Supabase não configurado ou outro erro no insert → `500`; sucesso → `201 { id, tipo }` na tabela certa |
| P2 | `app/api/webhooks/evolution/route.ts` (`handleMessage` e `after` simulados) | segredo ausente, errado ou de tamanho diferente → `401`; evento diferente de `messages.upsert` (inclusive `MESSAGES_UPSERT`) → `200` sem processar; `fromMe`, grupo (`@g.us`) e `status@broadcast` → `200` sem processar; mensagem válida → `200` e `handleMessage` agendado |
| P2 | `features/whatsapp/lib/handle-message.ts` (Supabase e Evolution simulados) | texto, legenda e mídia extraídos do payload; mensagem duplicada (upsert sem linha) não responde; mídia → upload com extensão do mimetype (`audio/ogg; codecs=opus` → `.ogg`); remetente via `find_whatsapp_sender` só com JID de telefone; falha na busca do remetente não impede a gravação; resposta provisória com o rótulo do tipo |

### 3. CI — GitHub Actions

Arquivo `.github/workflows/ci.yml`:

- Dispara em `pull_request` e `push` para `develop` e `main`.
- Passos: `npm ci` → `tsc --noEmit --noUnusedLocals --noUnusedParameters` (typecheck que
  também barra imports/variáveis não usados) → `npm test` → `npm run build`.
- Node 22, com cache do npm.
- Nenhum segredo é usado no CI: o build passa sem variáveis de ambiente (o cliente
  Supabase só é criado em tempo de execução).

Bloquear merge com CI falhando (*branch protection*) depende do admin do repositório e
está fora desta entrega.

## Fora de escopo nesta fase

- Testes de componentes React e do hook `useOnboardingFlow` (exigem ambiente DOM).
- `fetchCnpj.ts` e `submitOnboarding.ts` (wrappers finos de `fetch` no cliente).
- `app/api/cnpj/[cnpj]/route.ts` (apenas mapeia `reason` → status; coberto indiretamente pelo service).
- Testes de integração com Supabase real e testes E2E.
- Lint (TD-17) e meta de cobertura percentual.
- Correção de qualquer item do `tech-debt.md`.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `vitest.config.mts` | Alias `@/` e stub de `server-only` |
| `src/**/*.test.ts` | Testes listados no escopo |
| `src/test/fixtures.ts` | Respostas de onboarding válidas, compartilhadas entre testes |
| `.github/workflows/ci.yml` | Pipeline de CI |

Alterações em arquivos existentes: `package.json` / `package-lock.json` (Vitest + script `test`).

## Integração

A branch nasceu de `feat/integracao-banco-dados` e foi sincronizada com a `develop` após os
PRs #3 (banco-dados) e #4 (WhatsApp) e, de novo, após a reorganização de pastas (`e4523c8`). Integrada pelo PR #5 (`feat/qualidade-testes → develop`), aprovado em 05/12/2026,
com o CI verde. Resolveu TD-11 e TD-12 do `tech-debt.md`.
