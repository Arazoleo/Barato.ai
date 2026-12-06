# Qualidade: métricas de cobertura de testes

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `feat/cobertura` |
| sql_path | — |
| Status | rascunho |

## Objetivo

Medir a cobertura de testes em todo PR e tornar automática a regra do `docs/best-practices.md`
(seção 4): a lógica de Custo Real tem **100% de cobertura**. Hoje esse critério
(`docs/validators/cotacoes.md`, critério 3) só é verificado manualmente, e um PR pode reduzir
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
| Restante do projeto | Sem meta: só medido | Ver "Linha de base" |

Se a meta não for atingida, o comando sai com código diferente de 0 e o CI falha.

### 3. Linha de base (06/12/2026, `develop` em `1cc2130`)

| Métrica | Cobertura |
| :--- | :--- |
| Statements | 65,71% (437/665) |
| Branches | 69,14% (307/444) |
| Funções | 70,17% (120/171) |
| Linhas | 64,61% (398/616) |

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

Branch `feat/cobertura` a partir da `develop` (após o PR #7). Na mesma branch, fecha a
documentação do lint (`qualidade-lint.md` como implementado e TD-17 resolvido), que ficou
pendente quando o PR #6 foi mergeado. PR `feat/cobertura → develop`.
