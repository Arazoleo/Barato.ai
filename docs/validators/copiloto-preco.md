# Validador — Copiloto de preço no novo pedido

Recurso correspondente: `docs/resources/copiloto-preco.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Cálculo | `precoJusto.test.ts`: frete dividido, oferta incompleta fora, dois fornecedores no mínimo, mediana e os três avisos |
| 3 | Rota | `api/prices/route.test.ts`: `200`, `400`, `401` e `500` |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Digitar um produto já cotado por dois fornecedores | A barra aparece em até 1 segundo |
| 2 | Limite abaixo do mínimo, no meio e acima | Vermelho, laranja e verde |
| 3 | "Usar R$ X" | Preenche o preço máximo |
| 4 | Produto nunca cotado | Nada aparece e o pedido segue normal |
| 5 | Celular (375 px) e modo escuro | Legível e sem rolagem horizontal |
