# Validador: painel e pedidos ao vivo

Recurso correspondente: `docs/resources/painel.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Números do painel | `resumo.test.ts`: só pedidos em aberto entram, e "esperando decisão" exige oferta no ranking |
| 3 | Situação para o fornecedor | `resumo.test.ts`: cobre as cinco situações |
| 4 | O que fazer agora | `proximoPasso.test.ts`: cobre as cinco situações e o motivo da falha no envio |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Fornecedor responde com o pedido aberto na tela | Em até 5 segundos, aparece "Lendo a resposta"; depois, a oferta, sem recarregar |
| 2 | Painel aberto na mesma hora | Os números mudam sozinhos |
| 3 | "Pedir de novo" | Formulário com os mesmos itens e sem data |
| 4 | Conta de fornecedor | Vê só as próprias cotações; `/orders/new` e `/suppliers` voltam ao painel |
| 5 | Abrir `/conversations` | Lista à esquerda e a conversa na última mensagem; no celular, a lista vem primeiro |
| 6 | Celular (375 px), claro e escuro | Sem rolagem horizontal e tudo legível |
| 7 | "Reduzir movimento" ligado | Sem animações; os números continuam atualizando |
