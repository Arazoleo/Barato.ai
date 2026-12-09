# Validador: notificações

Recurso correspondente: `docs/resources/notificacoes.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Avisos de cada conta | `montar.test.ts` cobre todos os tipos, a ordem e a contagem de novas |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Fornecedor responde com o site aberto em qualquer página | Em até 5 segundos após a leitura, aparece "Sua oferta chegou!" e o sino mostra 1 |
| 2 | Abrir `/notifications` | Lista com a mais nova no topo; o número do sino some |
| 3 | Clicar no aviso | Abre o pedido |
