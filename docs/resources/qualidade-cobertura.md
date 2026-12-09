# Qualidade: métricas de cobertura de testes

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `feat/cobertura` |
| sql_path | — |
| Status | implementado |

## Objetivo

Medir a cobertura de testes em todo PR e tornar automática a regra do `docs/best-practices.md`
(seção 4): a lógica de Custo Real tem **100% de cobertura**. O mesmo vale para as decisões da negociação
(`contraproposta.ts` e `aplicarAceites.ts`). Hoje esses critérios (`docs/validators/cotacoes.md`,
critério 3, e `docs/validators/negociacao.md`, critério 2) só são verificados manualmente, e um PR pode reduzir
a cobertura sem que ninguém perceba.

## Escopo

### 1. Medição

- Provedor `v8` (`@vitest/coverage-v8`, já instalado pelo PR #7). Nenhuma dependência nova.
- Configuração em `vitest.config.mts`, bloco `test.coverage`:
  - mede `src/**/*.ts` (lógica, rotas e serviços), sem os próprios testes (`*.test.ts`) e sem
    `src/test/`;
  - componentes React (`.tsx`) ficam fora: não têm testes (ver `qualidade-testes.md`, "Fora de
    escopo") e o provedor não consegue analisar `.tsx` que nenhum teste importa;
  - saída em texto no terminal e no log do CI. A tabela lista só os arquivos abaixo de 100%,
    com as linhas não cobertas; o resumo geral vem no fim.
- Script `"test:coverage": "vitest run --coverage"`. O `npm test` continua sem medir
  cobertura, para ser rápido no dia a dia.

### 2. Meta obrigatória

| Escopo | Meta | Motivo |
| :--- | :--- | :--- |
| `src/features/cotacoes/lib/**` (custo real, elegibilidade, ranking) | 100% de linhas, branches, funções e statements | `docs/best-practices.md`, seção 4: core business |
| `src/features/negociacao/lib/contraproposta.ts` e `aplicarAceites.ts` | 100% de linhas, branches, funções e statements | `docs/validators/negociacao.md`, critério 2 |
| Restante do projeto | Sem meta: só medido | Ver "Linha de base" |

Se a meta não for atingida, o comando sai com código diferente de 0 e o CI falha.

### 3. Linha de base (06/12/2026, `develop` em `3125133`, após o PR #8)

| Métrica | Cobertura |
| :--- | :--- |
| Statements | 64,91% (542/835) |
| Branches | 66,28% (401/605) |
| Funções | 68,75% (154/224) |
| Linhas | 63,91% (487/762) |

Após os testes do TD-24 (parte da qualidade, branch `feat/testes-servidor`):

| Métrica | Cobertura |
| :--- | :--- |
| Statements | 69,46% (580/835) |
| Branches | 69,58% (421/605) |
| Funções | 72,76% (163/224) |
| Linhas | 68,63% (523/762) |

Em 07/12/2026, `develop` em `297830f`, após os PRs #13 e #14 (426 testes):

| Métrica | Cobertura |
| :--- | :--- |
| Statements | 74,29% (942/1268) |
| Branches | 72,42% (709/979) |
| Funções | 75,6% (248/328) |
| Linhas | 73,41% (848/1155) |

A maior parte do que falta está em arquivos com 0% (registrados no TD-24). Uma meta geral só
faz sentido depois que eles forem tratados; até lá, o número serve para acompanhar a evolução
a cada PR.

### 4. CI

O passo "Testes" (`npm test`) passa a ser "Testes e cobertura" (`npm run test:coverage`): roda os
mesmos testes e imprime a cobertura no log. Não há passo extra.

## Fora de escopo nesta fase

- Meta geral de cobertura (ver "Linha de base").
- Escrever os testes que faltam (TD-24).
- Publicar relatório HTML ou badge, ou comentar a cobertura no PR.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `vitest.config.mts` | Bloco `test.coverage` com o escopo e a meta |
| `package.json` | Script `test:coverage` |
| `.github/workflows/ci.yml` | Passo de testes passa a medir cobertura |

## Integração

Branch `feat/cobertura` a partir da `develop` (após o PR #7), sincronizada depois do PR #8. Na mesma branch, fecha a
documentação do lint (`qualidade-lint.md` como implementado e TD-17 resolvido), que ficou
pendente quando o PR #6 foi mergeado. Integrada pelo PR #9 (`feat/cobertura → develop`).
