# Validador — Negociação automática e aprovação do dono

Recurso correspondente: `docs/resources/negociacao.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm test` e `npm run build` saem com código 0 |
| 2 | 100% de cobertura nas decisões | `contraproposta.ts` e `aplicarAceites.ts`, medidos com `vitest --coverage` |
| 3 | Exemplo do recurso | Rodada 1 pede 85,40 por caixa; rodada 2 pede frete de 12,50; custos de 281,20 e 268,70 |
| 4 | Cada situação da tabela "O que pedir" | Um teste por linha e um com vários bloqueios juntos |
| 5 | Limite de rodadas | `max_rodadas` 0 nunca negocia; 2 envia no máximo duas contrapropostas |
| 6 | Oferta incompleta não é negociada | Sem frete, item ou data, o bot só pergunta o que falta |
| 7 | Preço máximo protegido | Mudar `preco_max` sem mudar a situação da oferta não muda os valores pedidos; nenhum texto cita concorrentes |
| 8 | Leitura das respostas | Um teste por linha da tabela "Como ler a resposta" |
| 9 | Aceite sem contraproposta é ignorado | "Fechado" logo após a cotação não grava oferta |
| 10 | Mensagens simultâneas | Duas ofertas ao mesmo tempo geram uma só contraproposta da mesma rodada |
| 11 | Falha no envio não gasta rodada | Com a Evolution fora, a rodada é reaproveitada na tentativa seguinte |
| 12 | Aprovação segura | Oferta antiga, vencida, incompleta, abaixo do pedido mínimo ou de outro pedido: `409`, sem fechar nada. Acima do limite, atrasada ou com outra forma de pagamento: aprova (`podeAprovar`) |
| 13 | Aprovação única | Duas aprovações ao mesmo tempo: uma responde `200`; a outra, `404` ou `409` |
| 14 | Dados do restaurante só para o vencedor | A mensagem aos outros não contém restaurante, vencedor nem preço |
| 15 | Banco | A migration roda duas vezes sem erro; RLS ligado; funções só para a `service_role` |

## Critérios funcionais (teste manual, com dados fictícios)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Fornecedor manda oferta completa e responde "pode ser" | O ranking mostra o preço novo |
| 2 | Fornecedor responde "não consigo" | A oferta continua no ranking e o bot não insiste |
| 3 | Dono aprova a melhor oferta | Vencedor recebe o pedido; os outros recebem o encerramento; a tela mostra a compra aprovada |
| 4 | Preço muda entre abrir a tela e aprovar | A tela pede para revisar e nada é fechado |
| 5 | Avaliação com o Gemini real | Aceite total, aceite parcial, valor novo, recusa e resposta ambígua lidos certo |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 a 4 e 7 | O que pedir e Regras de negócio |
| Automáticos 5 e 6 | Quando o agente faz uma contraproposta |
| Automáticos 8 e 9, funcionais 1, 2 e 5 | Como ler a resposta |
| Automáticos 10, 11 e 15 | Banco |
| Automáticos 12 a 14, funcionais 3 e 4 | Aprovação do dono |

## Cobrir a melhor oferta (09/12/2026)

- [ ] `cobrirMelhorOferta`: mesmo desconto nos itens, total igual ou abaixo do da 1ª colocada; nulo se já custa isso, se o desconto passar de 20% ou se a oferta estiver incompleta; mantém as condições da cotação.
- [ ] `reservarContraproposta`: a 2ª colocada recebe o pedido para cobrir (`cobrirCentavos`); a 1ª segue as regras de sempre.
- [ ] `conversar`: o texto cita o total sem dizer de quem; se a IA sair das regras, sai o texto fixo com o total.
