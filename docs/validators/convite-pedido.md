# Validador — Convite de fornecedor para um pedido aberto

Recurso correspondente: `docs/resources/convite-pedido.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Aceite | `api/invites/[token]/route.test.ts`: `200`, `401`, `404`, `409`, `500` e `502` |
| 3 | Só quem aceitou | O aceite envia a cotação só ao fornecedor logado, mesmo com outras não enviadas no pedido |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Fornecedor com conta abre o link e aceita | Recebe a cotação no WhatsApp e aparece no pedido |
| 2 | Pessoa sem conta abre o link | Faz o cadastro, volta ao convite e aceita |
| 3 | Aceitar duas vezes | Uma mensagem só |
| 4 | Pedido encerrado | A página diz que o convite não vale mais |
| 5 | Restaurante abre o link | A página diz que o convite é para fornecedores |
| 6 | Mapa aberto pelo pedido | Categoria do pedido, e o convite leva a ele |
| 7 | Celular (375 px) e modo escuro | Legível e sem rolagem horizontal |
