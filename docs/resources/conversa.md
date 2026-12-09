# Conversa natural com o fornecedor

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (lógica de servidor + banco) |
| Branch | `feat/conversa-natural` (a partir de `feat/trava-whatsapp`) |
| sql_path | `supabase/migrations/20261206000300_conversa.sql` |
| Status | aprovado |

## Objetivo

Deixar a conversa no WhatsApp parecida com a de uma pessoa: o fornecedor manda a oferta em
pedaços, pergunta, marca mensagens e recebe uma resposta só, que faz sentido com o que ele disse.

Vale para números cadastrados como fornecedor. Os outros são ignorados
(`whatsapp-integracao.md`).

## Regras de negócio (aprovadas pelo RN em 06/12/2026)

| # | Pergunta | Decisão |
| :--- | :--- | :--- |
| C1 | Quem escreve as mensagens? | A IA escreve, e o código decide os valores. Se o texto trouxer um número que o código não mandou, sai o texto fixo. A cotação, a confirmação da compra e o encerramento continuam fixos |
| C2 | O que responder a perguntas? | Só o que está na cotação: itens, bairro, data e pagamento. Para o resto, diz que não tem a informação. Nunca fala de limite nem de quem é a concorrência; o total da 1ª colocada só entra pelo código, em "Cobrir a melhor oferta" (`negociacao.md`) |
| C3 | E se perguntarem se é robô? | Diz a verdade: é o assistente virtual do Barato.ai |

## Juntar as mensagens

1. Cada mensagem gravada fica `pendente` e espera 10 segundos.
2. Se chegar outra nesse tempo, a espera recomeça. O total não passa de cerca de 1 minuto.
3. As pendentes são lidas juntas, como um lote, e geram **uma** resposta.
4. Só um lote por fornecedor é atendido de cada vez. Os outros esperam.
5. Se chegar mensagem nova enquanto o lote é lido, o bot não responde ainda: grava o que leu e
   deixa a resposta para o lote seguinte.

O controle fica no banco (`claim_message_batch`), porque cada mensagem chega numa requisição
separada. Se o servidor cair durante a espera, a mensagem entra no próximo lote. Se cair durante
a leitura, ela não é relida, para um "pode ser" antigo não aceitar uma proposta nova.

Figurinhas e reações são ignoradas, sem resposta.

## Memória

A IA recebe as 20 últimas mensagens da cotação, dos dois lados, e o que já está registrado na
oferta. Assim, "caixa de 10 kg" e, minutos depois, "150" formam um preço. Valores escritos só
pelo assistente nunca viram oferta.

De áudio, foto e PDF, a IA devolve também a transcrição, que entra na memória.

## Mensagem marcada

O trecho marcado vem no evento da Evolution e vai para a IA junto com a resposta. O código usa
a marcação em dois casos:

| Situação | Regra |
| :--- | :--- |
| Mais de uma cotação aberta | A mensagem marcada diz qual é. Sem marcação, o bot lista as cotações e pede para marcar |
| Marcou a última contraproposta | Vale como resposta a ela, mesmo depois de uma recusa |
| Marcou uma contraproposta antiga | Não aceita a atual: só valem valores escritos |
| Marcou mensagem de cotação encerrada | O bot avisa que ela já foi encerrada |

Um "ok" recebido antes do envio da contraproposta também não conta como resposta a ela.

## O que responder

| Situação depois da leitura | Resposta |
| :--- | :--- |
| Oferta incompleta | Pergunta só o que falta |
| Oferta completa, com algo a negociar | Contraproposta de `negociacao.md`, na mesma mensagem |
| Oferta completa, sem negociação | Anotou, e o restaurante vai avaliar |
| Recusou a contraproposta | Tudo bem, a oferta atual continua valendo |
| Saudação, pergunta ou "já te falo" | Responde ao que ele disse |
| Preço ambíguo ("caixa por 80") | Pergunta o que ficou em dúvida |
| Arquivo que não abre ou falha na leitura | Pede para enviar de novo (texto fixo) |
| Sem cotação aberta | Avisa; se ele ganhou a última, indica o contato do restaurante |

Para um simples "ok" ou "valeu", a IA pode não responder. O WhatsApp mostra "digitando..." por
2 segundos antes de cada resposta.

## Proteções do texto da IA

O código confere o texto antes de enviar. Se algo falhar, ou se o Gemini não responder, sai o
texto fixo da situação.

1. Números: só os da cotação e os da oferta já registrada do próprio fornecedor. Números por
   extenso e porcentagens não passam.
2. Contraproposta: a IA escreve em volta de `{proposta}`, e o código coloca os valores ali. Fora
   dali, não pode haver valor em dinheiro. Com mais de 3 pontos, sai a lista fixa.
3. Palavras barradas: as que fecham compra ("fechado", "confirmado", "aprovado"), as que citam
   concorrente e as que citam limite ou orçamento.
4. Tamanho de até 500 caracteres, sem links.

A IA não recebe o preço máximo, o nome do restaurante nem dados de outros fornecedores.

## Banco

### Novas colunas em `whatsapp_messages`

| Coluna | Uso |
| :--- | :--- |
| `atendimento` | `pendente`, `lendo` ou `concluida`; nulo para quem não entra na conversa |
| `atendimento_em` | quando entrou nesse estado |
| `quote_id` | cotação da mensagem |
| `transcricao` | conteúdo lido de áudio, foto ou PDF |

### Nova tabela `sent_messages`

Mensagens enviadas durante a cotação: `quote_id`, `counteroffer_id` (quando é contraproposta),
`message_id` do WhatsApp e `texto`. A confirmação da compra, que tem os dados do restaurante,
não é gravada. Valem as convenções de `cotacoes.md`: RLS ligado, acesso só para a `service_role`
e script que pode rodar de novo.

`offer_extractions` passa a ter uma linha por lote, ligada à última mensagem dele.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `src/features/conversation/lib/lote.ts` | Espera, reserva e conclusão do lote |
| `src/features/conversation/lib/mensagens.ts` | Lote, mensagem marcada e memória |
| `src/features/conversation/lib/escolherCotacao.ts` | De qual cotação é o lote (função pura) |
| `src/features/conversation/lib/situacoes.ts` | Objetivo e texto fixo de cada situação |
| `src/features/conversation/lib/respostaSegura.ts` | Proteções do texto (função pura) |
| `src/features/conversation/lib/escreverResposta.ts` | Pede o texto ao Gemini |
| `src/features/conversation/lib/conversar.ts` | Orquestra o atendimento |

Alterações em `handle-message.ts`, `evolution.ts`, `extracao`, `negociar.ts` e `enviarERegistrar.ts`.

## Limites conhecidos

- Cada lote usa até duas chamadas do Gemini, dentro das 15 por minuto do free tier.
- Há relato de versões da Evolution que não enviam a marcação em respostas de texto
  (EvolutionAPI/evolution-api#2794). Sem ela, a mensagem é lida como não marcada.

## Fora de escopo nesta fase

- Mensagens editadas ou apagadas pelo fornecedor.
- Reação (👍) como aceite.
- Levar ao dono uma pergunta que o bot não sabe responder.
- Conversa com restaurantes e números desconhecidos.
