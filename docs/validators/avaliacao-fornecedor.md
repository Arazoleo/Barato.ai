# Validador: avaliação de fornecedor

Recurso correspondente: `docs/resources/avaliacao-fornecedor.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | `npm run typecheck`, `npm run lint`, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Validação de entrada | `avaliacaoSchema.test.ts`: aceita 1 a 5 estrelas, booleano `chegouNoPrazo` e comentário opcional; recusa nota fora de 1..5, nota decimal, booleano ausente e comentário > 500 caracteres |
| 3 | Regra de data e cálculo de média | `regras.test.ts`: libera apenas quando `hoje > dataEntrega`; calcula média de estrelas, total e percentual no prazo por fornecedor |
| 4 | Rota de avaliação | `api/orders/[token]/review/route.test.ts`: testa `401` sem conta de restaurante, `404` pedido inexistente ou sem aprovação, `400` payload inválido ou antes da entrega, `409` pedido já avaliado e `201` sucesso |
| 5 | Ranking inalterado | `cotacoes.test.ts` continua passando com 100% de cobertura sem alteração de ordenação |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Pedido aprovado antes ou no dia da entrega | Mostra aviso de que a avaliação será liberada após a data de entrega |
| 2 | Pedido aprovado depois da data de entrega | Exibe formulário de 1 a 5 estrelas, "Chegou no prazo?" e comentário opcional |
| 3 | Enviar avaliação válida | Salva, recarrega e mostra a avaliação registrada no lugar do formulário |
| 4 | Tentar avaliar o mesmo pedido de novo | Formulário não aparece mais; chamada direta à API retorna `409` |
| 5 | Abrir pedido com oferta de fornecedor já avaliado | `OfertaCard` mostra média de estrelas, quantidade de avaliações e % no prazo, sem mudar a posição no ranking |
| 6 | Celular e modo escuro | Layout sem quebra em tela estreita e contraste adequado no modo escuro |
