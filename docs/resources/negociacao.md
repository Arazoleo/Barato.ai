# Negociação automática e aprovação do dono

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API + banco) |
| Branch | `feat/negociacao` (a partir de `feat/cotacoes`) |
| sql_path | `supabase/migrations/20261206000200_negociacao.sql` |
| Status | aprovado |

## Objetivo

Pedir condições melhores aos fornecedores, dentro do número de rodadas que o dono definiu, e
fechar a compra só depois da aprovação dele.

O código decide o que pedir e com quais valores. A IA interpreta a resposta do fornecedor e,
desde `conversa.md`, escreve a contraproposta em volta dos valores que o código coloca.

## Regras de negócio

### Definidas pelo RN em 06/12/2026

1. O agente pode pedir desconto no preço, frete menor e ajuste no pedido mínimo.
2. O agente nunca revela o preço máximo do dono nem o nome dos concorrentes.
3. Quando o dono aprova, o bot confirma o pedido com o vencedor, avisa os outros que a
   cotação encerrou e fecha o pedido.

### Aprovadas pelo RN em 06/12/2026

| # | Pergunta | Decisão | Motivo |
| :--- | :--- | :--- | :--- |
| N1 | Quando negociar? | Assim que a oferta de cada fornecedor estiver completa | Não depende de esperar todos responderem |
| N2 | Quanto de desconto pedir? | 5% sobre o preço do próprio fornecedor; 10% quando o custo real passa do limite | A conta parte do preço dele, então o valor pedido não mostra o limite do dono |
| N3 | Pedir também entrega no prazo e outra forma de pagamento? | Sim, quando a oferta estiver fora do ranking por isso | O fornecedor já recebeu essas condições na cotação, e o pedido pode salvar a oferta |

## Quando o agente faz uma contraproposta

Depois de gravar uma oferta, se todas as condições valerem:

- a oferta tem todos os itens, frete e data de entrega;
- o pedido e a cotação estão abertos;
- o número de contrapropostas enviadas é menor que `max_rodadas`;
- o fornecedor não recusou a contraproposta anterior;
- há algo a pedir.

A contraproposta vai na resposta ao lote de mensagens que completou a oferta (`conversa.md`).
Enquanto uma contraproposta está sem resposta, o agente não envia outra. O pedido do dono pode
substituí-la (`recusa.md`).

## O que pedir

| Situação da oferta | Pedido |
| :--- | :--- |
| Custo real acima do limite | 10% de desconto em todos os itens |
| Abaixo do pedido mínimo | Aceitar o valor da compra como está |
| Entrega depois da data limite (N3) | Entregar até a data limite |
| Forma de pagamento incompatível (N3) | Aceitar uma das formas do pedido |
| Dentro dos limites, rodada ímpar | 5% de desconto em todos os itens |
| Dentro dos limites, rodada par | Metade do frete; se já for grátis, 5% de desconto nos itens |

- Os quatro primeiros casos tiram a oferta do ranking, então vêm antes: a contraproposta
  reúne todos os que se aplicam e não pede mais nada.
- O preço pedido é arredondado para baixo, no centavo, e nunca é menor que R$ 0,01. Se o
  arredondamento não mudar o preço, o item fica fora do pedido.
- Se o desconto deixar a compra abaixo do pedido mínimo, a contraproposta também pede para
  aceitar esse valor. Sem isso, aceitar o desconto tiraria a oferta do ranking.
- Oferta vencida e pedido com a data limite passada não são negociados.
- O agente não inventa concorrência: só cita uma condição melhor quando ela existe de verdade (abaixo).

## Cobrir a melhor oferta (Leonardo, RN, 09/12/2026, branch `feat/cobrir-melhor-oferta`)

Quando o dono testou com fornecedores reais, faltou o argumento mais comum de compra: "achei com outro por X".

- Vale para quem **não está em 1º lugar** quando já existe uma 1ª colocada no ranking (oferta real, completa e dentro
  dos limites). Vem antes das regras da tabela acima.
- O agente cita o **total da 1ª colocada, já com frete** (decisão do RN), e pede o mesmo desconto em todos os itens
  para o custo real da oferta ficar igual ou abaixo desse total. Frete e taxas ficam como estão. As condições da
  cotação que a oferta não cumpre (entrega, pagamento, pedido mínimo) entram junto, como sempre.
- Não usa se o desconto necessário passar de **20%**: o pedido seria irreal, e valem as regras da tabela.
- Nunca diz de quem é a condição, nem o limite do dono. O valor vem do código, nunca da IA.
- Texto fixo: "Recebi uma condição de R$ X no total, já com frete. Consegue cobrir? Ficaria assim:" e os preços. Na
  mensagem da IA, o código encaixa os preços e o total ("…, para cobrir uma condição de R$ X no total com frete que
  recebi"); a IA não escreve valores.

Exemplo: A está em 1º com R$ 280,00 (3 caixas a R$ 85,00 e frete de R$ 25,00). B ofereceu as caixas a R$ 89,90 com o
mesmo frete (R$ 294,70). O agente pede a B as caixas a R$ 85,00, citando os R$ 280,00.

### Exemplo

Forn A ofereceu a caixa de 20 kg por R$ 89,90, com frete de R$ 25,00. São 3 caixas.

| Rodada | Pedido do agente | Se aceitar |
| :--- | :--- | :--- |
| 1 | Caixa por R$ 85,40 (5%) | 256,20 + 25,00 = R$ 281,20 |
| 2 | Frete de R$ 12,50 (metade) | 256,20 + 12,50 = R$ 268,70 |

## Como ler a resposta

A IA recebe a lista do que foi pedido e devolve mais dois campos:

| Campo | Conteúdo |
| :--- | :--- |
| `aceites[]` | pedidos aceitos: `preco`, `frete`, `pedido_minimo`, `entrega`, `pagamento` |
| `recusou` | verdadeiro se o fornecedor disser que não melhora a oferta |

| Resposta | Resultado |
| :--- | :--- |
| "Pode ser", "fechado" | o código aplica os valores que ele mesmo pediu |
| "Preço ok, frete não dá" | aplica só o preço |
| "Faço por 87" | grava o valor novo, como em `extracao-ofertas.md` |
| "Não consigo" | mantém a oferta e não negocia mais com esse fornecedor |
| Não dá para saber o que foi aceito | `revisao`; a oferta anterior continua valendo |

Se a mensagem trouxer um valor e um aceite para o mesmo ponto, vale o valor escrito. Um
aceite nunca cria valores: sem contraproposta aguardando resposta, ou marcada por ele (`conversa.md`), é ignorado. Assim, um
"ok, valeu" depois de "faço por 87" não vira aceite do valor que o agente tinha pedido.

A IA recebe a oferta registrada do próprio fornecedor, a conversa e o texto da contraproposta,
que ele já conhece. Assim, "faço a caixa por 87" usa o tamanho de caixa já
combinado. O preço máximo continua fora.

## Aprovação do dono

1. Cada oferta do ranking tem o botão **"Aprovar"**. Um modal pede confirmação e mostra
   fornecedor, custo real e data de entrega.
   Desde 09/12/2026, por decisão do RN, as ofertas acima do limite de preço, com entrega atrasada ou
   com outra forma de pagamento têm **"Aprovar assim mesmo"**, e a confirmação avisa. Não dá para
   aprovar oferta incompleta, vencida ou abaixo do pedido mínimo do fornecedor. O ranking não muda.
2. O servidor confere de novo se a oferta é a mais recente daquele fornecedor e se ainda pode ser
   aprovada. Se algo mudou, nada é fechado e a tela pede para revisar.
3. O banco grava a oferta aprovada e encerra o pedido e as cotações de uma vez. Dois cliques
   não fecham dois pedidos.
4. O bot envia as mensagens. Se alguma falhar, a compra continua aprovada e a tela oferece
   "Tentar enviar de novo".

| Destinatário | Mensagem |
| :--- | :--- |
| Vencedor | Itens, embalagens, total, entrega e pagamento. Só aqui vão o nome do restaurante, o endereço, o responsável, o telefone e o horário de recebimento |
| Outros que receberam a cotação | A cotação foi encerrada, com agradecimento. Sem vencedor nem preço |

Depois da aprovação, a tela mostra o telefone do fornecedor, para o dono resolver qualquer
detalhe direto com ele. O pagamento continua fora da plataforma.

Se nenhuma oferta servir, o dono pode recusar e pedir outra condição: ver `recusa.md`.

## Banco

### Nova tabela `counteroffers`

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `quote_id` | uuid, FK `quotes` | apagada junto com a cotação |
| `offer_id` | uuid, FK `offers` | oferta que originou o pedido |
| `rodada` | int | de 1 em diante; única por cotação, para mensagens simultâneas não gerarem duas |
| `pedidos` | jsonb | o que foi pedido, com os valores |
| `enviada_em`, `erro_envio` | timestamptz, text | resultado do envio; só conta como rodada a que foi enviada |
| `respondida_em` | timestamptz | quando o fornecedor aceitou, recusou ou mandou um valor novo |

Se o envio falhar, a mesma rodada é usada na próxima tentativa.

### Novas colunas

| Coluna | Uso |
| :--- | :--- |
| `purchase_requests.approved_offer_id` | oferta aprovada |
| `quotes.negociacao_encerrada` | o fornecedor recusou melhorar |
| `quotes.aviso_final_em`, `quotes.erro_aviso_final` | envio da confirmação ou do encerramento |

`offers.rodada`, hoje sempre 0, passa a guardar a última contraproposta enviada. Valem as
mesmas convenções de `cotacoes.md`: RLS ligado, acesso só para a `service_role` e script que
pode rodar de novo.

## API

| Rota | Resposta |
| :--- | :--- |
| `POST /api/orders/{token}/approve` com `{ offerId }` | `200`; `404` pedido não encontrado ou encerrado; `409` oferta mudou ou saiu dos limites |

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `src/features/negotiation/lib/contraproposta.ts` | Decide o que pedir (função pura) |
| `src/features/negotiation/lib/aplicarAceites.ts` | Aplica os valores aceitos (função pura) |
| `src/features/negotiation/lib/mensagens.ts` | Textos da contraproposta, da confirmação e do encerramento |
| `src/features/negotiation/lib/negociar.ts` | Verifica as condições e reserva a rodada |
| `src/features/negotiation/lib/aprovarOferta.ts` | Confere e grava a aprovação |
| `src/features/negotiation/lib/enviarAvisosFinais.ts` | Confirma com o vencedor e avisa os outros |
| `src/features/orders/lib/enviarERegistrar.ts` | Envio pelo WhatsApp com registro do resultado, comum a todas as mensagens |
| `src/app/api/orders/[token]/approve/route.ts` | Rota da aprovação |

Alterações em `extracao` (novos campos), `pedidos` (botão, resultado e reenvio) e
`handle-message.ts` (resposta com a contraproposta).

## Riscos

- Sem login, quem tem o link do pedido pode aprovar a compra e fazer o bot enviar os dados do
  restaurante ao fornecedor. Continua valendo só para dados fictícios (TD-28).

## Fora de escopo nesta fase

- Usar o preço de um fornecedor para pressionar outro.
- Lembrar o fornecedor que não respondeu.
- Cancelar uma compra já aprovada.
