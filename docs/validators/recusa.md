# Validador — Recusa de oferta e retomada da negociação

Recurso correspondente: `docs/resources/recusa.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | 100% de cobertura no pedido do dono | `pedidoDoDono.ts`, medido com `vitest --coverage` |
| 3 | Valores do dono sem mudança | O preço, o frete e a data pedidos são os que ele escreveu |
| 4 | Valor que não melhora | Preço igual ou maior, preço zero, frete maior, data depois da atual ou no passado, item fora da oferta: `400`, sem recusar |
| 5 | Complementos | Pagamento, data limite e pedido mínimo entram só quando a oferta precisa deles |
| 6 | Tudo em branco | Recusa sem enviar mensagem |
| 7 | Oferta mudou | `409`, sem recusar e sem enviar |
| 8 | Falha no envio | `502`; a oferta fica recusada e o novo pedido reaproveita a rodada |
| 9 | Última contraproposta | Com uma antiga sem resposta, vale a mais recente para "aguardando resposta" |
| 10 | Banco | A migration roda duas vezes sem erro; `refuse_offer` só para a `service_role`; pedidos simultâneos geram uma mensagem; passa de `max_rodadas`; depois dele, `start_counteroffer` devolve nulo |

## Critérios funcionais (teste manual, com dados fictícios)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Recusar pedindo preço menor; fornecedor diz "pode ser" | A oferta volta ao ranking com o preço pedido, e o bot não pede mais nada |
| 2 | Fornecedor responde com outro valor | A oferta volta ao ranking com esse valor |
| 3 | Fornecedor responde "não consigo" | A oferta fica em "Recusadas por você", com o aviso e o botão "Aprovar" |
| 4 | Recusar com tudo em branco | A oferta sai do ranking e nada chega ao fornecedor |
| 5 | Aprovar uma oferta recusada | A compra fecha normalmente |
| 6 | Celular (375 px) | Formulário sem rolagem horizontal |
| 7 | Escrita com o Gemini real | O texto passa pelas proteções e traz os valores do dono |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 a 5 | Conferência dos valores |
| Automáticos 6 a 8 | Fluxo e API |
| Automáticos 9 e 10 | Regras propostas e Banco |
| Funcionais 1 a 6 | Fluxo e Regras propostas |
| Funcional 7 | Mensagem |
