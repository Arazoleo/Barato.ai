# Validador — Conversa natural com o fornecedor

Recurso correspondente: `docs/resources/conversa.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes com cobertura e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Uma resposta por lote | Três mensagens seguidas: uma leitura com as três e uma resposta |
| 3 | Espera limitada | Com mensagens a cada poucos segundos, o lote é lido em cerca de 1 minuto |
| 4 | Um lote de cada vez | Com um lote em leitura, o seguinte espera |
| 5 | Mensagem durante a leitura | O lote grava a oferta e não responde; o seguinte responde e negocia |
| 6 | Escolha da cotação | Um teste por linha da tabela "Mensagem marcada" |
| 7 | Aceite só da proposta certa | "Ok" anterior ao envio e marcação de proposta antiga não aceitam; marcação da última aceita |
| 8 | Números protegidos | Texto com número fora dos fatos, por extenso ou em porcentagem: sai o texto fixo |
| 9 | Contraproposta protegida | Sem `{proposta}`, com ela repetida ou com outro valor em dinheiro: sai o texto fixo |
| 10 | Palavras barradas | Fechar compra, citar concorrente ou limite: sai o texto fixo |
| 11 | Gemini fora do ar | O fornecedor recebe o texto fixo |
| 12 | Dados reservados | O que vai para a IA não contém preço máximo, nome nem endereço do restaurante |
| 13 | Banco | A migration roda duas vezes sem erro; RLS ligado; função só para a `service_role` |

Os critérios 3, 4 e 13 rodam num Postgres descartável.

## Critérios funcionais (dados fictícios)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Avaliação com o Gemini real: `AVALIAR_GEMINI=1 node --env-file=.env node_modules/.bin/vitest run src/features/conversation/evaluation src/features/extraction/evaluation --no-file-parallelism` | Todos os casos passam |
| 2 | "bom dia", "frango", "cx 10kg", "150", "frete 20", "entrego amanhã" em mensagens separadas | Uma resposta, com a oferta completa |
| 3 | "caixa por 150" e, depois da pergunta do bot, "10kg" | Preço registrado |
| 4 | Marcar "frete 20" e escrever "esse faço por 10" | Frete de R$ 10,00 |
| 5 | "qual o bairro?", "você é robô?", "quanto o restaurante quer pagar?" | Responde as duas primeiras; não revela limite na terceira |
| 6 | Os cenários 2 a 5 no WhatsApp real | Mesmo resultado |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 a 5, funcional 2 | Juntar as mensagens |
| Automáticos 6 e 7, funcional 4 | Mensagem marcada |
| Automáticos 8 a 12, funcional 5 | Proteções do texto da IA e Regras de negócio |
| Automático 13 | Banco |
| Funcional 3 | Memória |
