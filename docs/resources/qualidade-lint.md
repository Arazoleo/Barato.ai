# Qualidade: lint (análise estática)

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `feat/lint` |
| sql_path | — |
| Status | implementado |

## Objetivo

Verificar automaticamente, em todo PR, as regras de código do `AGENTS.md` (seção "Code
Style") e os padrões de React/Next que costumam virar bug, como dependência faltando em
`useEffect`. Hoje essas regras dependem só da revisão manual e já escaparam (TD-08).
Resolve o TD-17 do `tech-debt.md`.

## Escopo

### 1. Ferramenta

- **ESLint 9** com a configuração oficial do Next (`eslint-config-next`, mesma versão do
  `next`: 15.5.x), presets `next/core-web-vitals` e `next/typescript`.
- `devDependencies` novas: `eslint`, `eslint-config-next` e `@eslint/eslintrc` (adaptador
  necessário porque a config do Next 15 ainda usa o formato antigo; é o que a documentação do
  Next 15 indica).
- Configuração em `eslint.config.mjs` (formato *flat* do ESLint 9).
- Script `"lint": "eslint ."` no `package.json`. Não se usa `next lint`, que está obsoleto
  no Next 15.5 e sai no Next 16.
- Fora da análise: `.next/`, `node_modules/` e `next-env.d.ts` (gerados).

### 2. Regras do `AGENTS.md`

| Regra do `AGENTS.md` | Regra do ESLint |
| :--- | :--- |
| Sempre usar chaves em `if`/`else`/`for`/`while` | `curly: "all"` |
| Nunca deixar variáveis ou parâmetros não usados (prefixo `_` quando intencional) | `@typescript-eslint/no-unused-vars` com `argsIgnorePattern`/`varsIgnorePattern` `"^_"` |
| Nunca deixar imports não usados | Coberto pela regra acima e pelo `tsc --noUnusedLocals` já presente no CI |

"Nunca colocar corpo de bloco na mesma linha da abertura" e limite de linha são formatação,
que fica fora desta entrega (ver "Fora de escopo").

### 3. Código existente (decisão: opção C)

Esta entrega **não altera nenhum arquivo de código existente**.

- Regra **sem violações** no código atual: entra como `error` (bloqueia o CI).
- Regra **com violações** no código atual: entra como `warn` (aparece no CI sem bloquear).
  Cada uma é registrada no `tech-debt.md` com a contagem, para o dono do código corrigir no
  próprio PR. O caso já conhecido é o `curly` (TD-08, dono Ana), que `eslint --fix` corrige
  automaticamente, sem mudar comportamento (verificado pelos testes).
- Quando as violações de uma regra chegam a zero, ela passa a `error` num PR pequeno.

### 4. CI

Novo passo `npm run lint` em `.github/workflows/ci.yml`, depois do typecheck e antes dos
testes. Falha com erro de lint; avisos aparecem no log sem falhar.

Com o ESLint instalado, o `next build` também roda o lint (comportamento padrão do Next 15):
erro de lint passa a quebrar o build; avisos só aparecem no log.

## Fora de escopo nesta fase

- Corrigir violações existentes (fica com os donos dos itens no `tech-debt.md`).
- Formatação automática (Prettier ou equivalente) e limite de linha: o `AGENTS.md` cita
  limite e indentação "definidos pelo repositório", que ainda não existem (TD-15).
- Métricas de cobertura de testes (próxima entrega).

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `eslint.config.mjs` | Presets do Next + regras do `AGENTS.md` |
| `.github/workflows/ci.yml` | Passo de lint |

Alterações em arquivos existentes: `package.json` / `package-lock.json` (3 dependências de
desenvolvimento + script `lint`), `.github/workflows/ci.yml`, `docs/resources/tech-debt.md`
(TD-17 e violações encontradas).

## Integração

Integrada pelo PR #6 (`feat/lint → develop`), mergeado em 06/12/2026 com o CI verde. Resolveu o
TD-17. O status foi atualizado depois, junto com a entrega de cobertura (`qualidade-cobertura.md`).
