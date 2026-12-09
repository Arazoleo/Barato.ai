# Validador — Pedidos: tela, busca de fornecedores e envio das cotações

Recurso correspondente: `docs/resources/pedidos.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm test` e `npm run build` saem com código 0 |
| 2 | Pedido inválido é recusado | Sem itens, quantidade 0, preço com 3 casas, data passada ou inexistente e categoria fora do catálogo: `400` |
| 3 | Dono do pedido | `acaoDoPedido.test.ts`: sem login, `401`; pedido de outro restaurante, `404` |
| 4 | Busca de fornecedores | Só recebe cotação quem bate em categoria, UF e canal WhatsApp |
| 5 | Mensagem sem dados reservados | O texto não contém preço máximo, nome nem CNPJ do restaurante |
| 6 | Número do WhatsApp | `(11) 98765-4321` e `5511987654321` viram `5511987654321` |
| 7 | Falha no envio não perde o pedido | Com a Evolution fora, responde `201` e grava `erro_envio`; o reenvio só pega as não enviadas |
| 8 | Funções restritas | `create_purchase_request` e `save_offer_extraction` só executam com `service_role` |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Criar um pedido pela tela | Abre a página do pedido, com os fornecedores contatados |
| 2 | Fornecedor responde com oferta completa | Em até 5 segundos após a extração, a oferta aparece no ranking |
| 3 | Fornecedor responde sem frete | Aparece fora do ranking, com o motivo, e o bot pergunta o frete |
| 4 | Encerrar o pedido | Novas respostas não geram oferta para ele |
| 5 | Token inexistente ou de outro restaurante | Página 404 |
| 6 | Celular (375 px) | Formulário e resultado sem rolagem horizontal |
| 7 | Em `/orders/new`, clicar em "Voltar ao início" | Abre a tela inicial (`/`); o link tem foco visível ao navegar pelo teclado |
| 8 | Avaliar o HTML de `/orders/new` no AMAWeb | Nota 10, sem erros; o leitor de tela anuncia o grupo "Formas de pagamento aceitas" |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 e 3 | API e Acesso |
| Automático 4 | Busca de fornecedores |
| Automáticos 5 a 7 | Mensagem ao fornecedor |
| Automático 8 | Fluxo |
| Funcionais 1 a 8 | Telas, API e Acesso |
