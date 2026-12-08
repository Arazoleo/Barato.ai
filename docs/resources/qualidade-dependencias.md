# Qualidade: vulnerabilidades em dependências

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `chore/lint-curly-postcss` |
| sql_path | — |
| Status | implementado |

## Objetivo

Zerar o alerta do `npm audit` (TD-27) sem trocar a versão principal do Next.

## Situação (07/12/2026, `develop` em `297830f`)

`npm audit`: 2 vulnerabilidades (1 alta, 1 moderada), as duas da mesma origem.

- O `next@15.5.29` fixa `postcss@8.4.31` como dependência própria
  (`node_modules/next/node_modules/postcss`). Essa versão tem falhas de XSS na saída do CSS
  (GHSA-qx2v-qp2m-jg93) e de leitura de arquivos `.map` via `sourceMappingURL`
  (GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849).
- A moderada é o próprio `next`, marcado como vulnerável por depender desse `postcss`.
- O resto do projeto já usa `postcss@8.5.34`, que tem as correções (via `@tailwindcss/postcss`
  e `vite`).
- A correção sugerida pelo `npm audit fix --force` sobe para o `next@16`, que tem mudanças
  incompatíveis. Fica fora.
- Risco prático baixo: o `postcss` do Next só roda no build e só processa o CSS do próprio
  projeto. As falhas dependem de CSS escrito por um atacante.

## Escopo

- Bloco `overrides` no `package.json` que obriga o `next` a usar o mesmo `postcss` do resto do
  projeto:

  ```json
  "overrides": {
    "next": {
      "postcss": "^8.5.34"
    }
  }
  ```

- `package-lock.json` regenerado: sai a cópia `node_modules/next/node_modules/postcss` e o
  `next` passa a usar o `postcss@8.5.34` da raiz.
- Testado numa cópia do `package.json` e do `package-lock.json` (`npm install
  --package-lock-only`): `npm audit` com 0 vulnerabilidades.
- Nenhuma dependência nova e nenhuma versão principal trocada (`postcss` 8.4 → 8.5).

## Fora de escopo

- Subir para o Next 16.
- Rodar o `npm audit` no CI: hoje o alerta fica no histórico do `tech-debt.md`. Entra se
  aparecer nova vulnerabilidade.
- Remover o `overrides`: deixa de ser necessário quando o projeto subir para um Next que já
  traga o `postcss` corrigido.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `package.json` | Bloco `overrides` |
| `package-lock.json` | Árvore regenerada com `postcss@8.5.34` para o `next` |
