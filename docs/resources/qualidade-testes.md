# Qualidade: testes automatizados e CI

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `feat/qualidade-testes` (base: `feat/integracao-banco-dados` @ `0572580`) |
| sql_path | — |
| Status | rascunho |

## Objetivo

Criar a base de qualidade do projeto: testes unitários automatizados do onboarding e um
pipeline de CI que verifica cada push e PR. Atende ao `best-pratices.md` (seção 4) e
torna verificáveis, sem intervenção manual, os critérios automáticos de `docs/validators/`.

## Escopo

### 1. Test runner

- **Vitest** como `devDependency` (sem outras dependências novas).
- Script `"test": "vitest run"` no `package.json`.
- `vitest.config.ts` mínimo, apenas com:
  - alias `@/` → `src/` (o mesmo do `tsconfig.json`);
  - stub do pacote `server-only`, que lança erro fora do runtime do Next.
- Testes ficam ao lado do código testado, com sufixo `.test.ts`.
- **Nenhum arquivo de código existente é alterado** para viabilizar os testes.

### 2. Cobertura — o que será testado

Os testes verificam o **comportamento atual do código** (proteção contra regressão). Onde o
código diverge da documentação, a divergência fica registrada em `tech-debt.md` (TD-08) e
não é "corrigida" pelo teste.

| Prioridade | Módulo | Casos principais |
| :--- | :--- | :--- |
| P1 | `features/onboarding/lib/validators.ts` | e-mail válido/inválido; telefone com 10 e 11 dígitos e curto; UF válida, minúscula e inexistente; número `"1000"`, `"1000-A"`, `"S/N"`, `"SN"`, vazio, só letras |
| P1 | `features/onboarding/lib/fieldFormats.ts` | `validateInput`: obrigatório × opcional; cada formato (`text`, `email`, `phone`, `time`, `integer` com `min`/`max`); máscaras de telefone e CNPJ em entrada parcial e completa |
| P1 | `features/onboarding/lib/flow.ts` | perguntas visíveis por tipo de conta (`when`); `getNextCursor` → primeira pendente ou `REVIEW_CURSOR`; string vazia conta como respondida; `formatAnswer` com rótulos de opção e "Sem complemento"; `getCurrentStepId` |
| P1 | `features/onboarding/lib/mapToDb.ts` | fornecedor e restaurante completos → linha esperada; `sim`/`nao` → boolean; `pedidoMinimo` numérico, vazio e inválido → `number`/`null`; seleção única vira lista; opcionais vazios → `null`; `trim` |
| P1 | `features/onboarding/lib/onboardingSchema.ts` | payload válido de cada tipo; `tipoConta` inválido; campo obrigatório ausente gera erro no caminho certo; listas vazias; horário inválido; `restricaoCaminhoes = sim` sem detalhe |
| P2 | `lib/cnpj/service.ts` (com `fetch` simulado) | CNPJ ativo → dados e endereço montados; `404`/`400` → `inexistente`; situação ≠ ATIVA → `inativa`; erro de rede e `5xx` → `api`; normalização da máscara na URL |
| P2 | `app/api/onboarding/route.ts` (Supabase e `lookupCnpj` simulados) | JSON inválido → `400`; schema inválido → `400` com `errors`; CNPJ inexistente/inativo → `422`; BrasilAPI fora → `502`; Supabase não configurado ou erro no insert → `500`; sucesso → `201 { id, tipo }` na tabela certa |

### 3. CI — GitHub Actions

Arquivo `.github/workflows/ci.yml`:

- Dispara em `pull_request` e `push` para `develop` e `main`.
- Passos: `npm ci` → `npm run typecheck` → `npm test` → `npm run build`.
- O build recebe valores **fictícios** de `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`;
  nenhum segredo real é usado no CI.

Bloquear merge com CI falhando (*branch protection*) depende do admin do repositório e
está fora desta entrega.

## Fora de escopo nesta fase

- Testes de componentes React e do hook `useOnboardingFlow` (exigem ambiente DOM).
- `fetchCnpj.ts` e `submitOnboarding.ts` (wrappers finos de `fetch` no cliente).
- `app/api/cnpj/[cnpj]/route.ts` (apenas mapeia `reason` → status; coberto indiretamente pelo service).
- Código da branch `feat/integracao-wpp` (ainda não integrada; ver TD-03, TD-07).
- Testes de integração com Supabase real e testes E2E.
- Lint (TD-19) e meta de cobertura percentual.
- Correção de qualquer item do `tech-debt.md`.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `vitest.config.ts` | Alias `@/` e stub de `server-only` |
| `src/**/*.test.ts` | Testes listados no escopo |
| `.github/workflows/ci.yml` | Pipeline de CI |

Alterações em arquivos existentes: `package.json` / `package-lock.json` (Vitest + script `test`).

## Integração

PR `feat/qualidade-testes → develop` somente após `feat/integracao-banco-dados` ser
integrada à `develop`. Se ela for integrada com squash, rebasear com
`git rebase --onto origin/develop 0572580 feat/qualidade-testes`.
