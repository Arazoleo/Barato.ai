# Recusa de oferta e retomada da negociação

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API + banco) |
| Branch | `feat/recusar-oferta` (a partir de `feat/conversa-natural`) |
| sql_path | `supabase/migrations/20261207000000_recusa.sql` |
| Status | aprovado: funcionalidade pedida pelo RN em 07/12/2026 e regras R1 a R6 aprovadas em 08/12/2026 |

## Objetivo

O dono recusa uma oferta, diz o que precisa melhorar, e o bot volta a falar com o fornecedor, sem
precisar encerrar o pedido e criar outro.

## Fluxo

1. Na página do pedido, o dono clica em **"Recusar"** numa oferta.
2. Ele preenche o que quer: preço por embalagem, frete ou data de entrega. O que ficar em branco
   continua como está.
3. O bot pede essas condições ao fornecedor. A oferta sai do ranking e vai para "Recusadas por você".
4. Quando o fornecedor responde com uma oferta atualizada, ela volta a concorrer no ranking.

Com tudo em branco, a oferta é só recusada e o fornecedor não recebe mensagem.

## Regras

| # | Pergunta | Regra | Motivo |
| :--- | :--- | :--- | :--- |
| R1 | Quais valores o bot pede? | Os que o dono escrever, sem mudança. A tela avisa que o fornecedor vai recebê-los | O preço máximo do pedido continua em segredo |
| R2 | Conta no número de rodadas? | O pedido do dono pode passar de `max_rodadas`, que limita só o agente | É uma decisão dele, uma de cada vez |
| R3 | O agente continua negociando sozinho depois? | Não, com esse fornecedor | Se ele aceita o que o dono pediu, pedir mais 5% seria quebrar o combinado |
| R4 | E se já houver uma contraproposta sem resposta? | O pedido do dono vale no lugar dela | A última mensagem enviada é a que um "pode ser" aceita |
| R5 | E se o fornecedor já disse que não melhora? | O dono pode pedir de novo | Ele pode querer mudar outra condição |
| R6 | Dá para aprovar uma oferta recusada? | Sim, nas mesmas condições das outras (`negociacao.md`) | O dono pode mudar de ideia, ou o fornecedor pode não melhorar |

## Conferência dos valores

| Campo | Aceito |
| :--- | :--- |
| Preço por embalagem | maior que zero e menor que o atual |
| Frete | de zero até menos que o atual |
| Entrega | de hoje até antes da data atual |

Para o "pode ser" do fornecedor colocar a oferta de volta no ranking, o código acrescenta ao pedido
do dono:

- forma de pagamento do pedido, se a da oferta não servir;
- data limite do pedido, se a entrega estiver atrasada e o dono não pedir outra data;
- aceitar o valor da compra, se ela ficar abaixo do pedido mínimo.

Só pode ser recusada por aqui a oferta com todos os itens, frete e data, e ainda válida. Nas
incompletas, o bot já está perguntando o que falta.

## Mensagem

Segue `conversa.md`: a IA escreve em volta de `{proposta}`, e o código coloca os valores. Se ela
falhar, sai o texto fixo. A resposta do fornecedor é lida como a de qualquer contraproposta
(`negociacao.md`).

Se o envio falhar, a oferta fica recusada, a tela avisa e o dono pode pedir de novo.

## API

`POST /api/orders/{token}/reject` com `{ offerId, precos: [{ requestItemId, preco }], frete, entregaAte }`.
`frete` e `entregaAte` podem ser nulos.

| Resposta | Quando |
| :--- | :--- |
| `200` | recusada e, se houver pedido, mensagem enviada |
| `400` | valor que não melhora a oferta ou dados inválidos |
| `404` | pedido não encontrado ou encerrado |
| `409` | a oferta mudou, ou outra mensagem está saindo para esse fornecedor |
| `502` | recusada, mas a mensagem não foi enviada |

## Banco

| Item | Uso |
| :--- | :--- |
| `offers.recusada_em` | quando o dono recusou. Fica na oferta, e não na cotação: a oferta seguinte volta ao ranking |
| `counteroffers.pedida_pelo_dono` | separa o pedido do dono dos automáticos (R3) |
| `refuse_offer` | recusa e reserva a mensagem de uma vez, com a cotação travada. Um pedido novo limpa `quotes.negociacao_encerrada` |
| `start_counteroffer` | nova versão, que aplica a R3 |

Depois desta migration, não rodar de novo a `20261206000200_negociacao.sql` sozinha: ela traz a
versão antiga de `start_counteroffer`.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `src/features/negotiation/lib/pedidoDoDono.ts` | Confere os valores e monta a contraproposta (função pura) |
| `src/features/negotiation/lib/contrapropostas.ts` | Última contraproposta enviada (função pura) |
| `src/features/negotiation/lib/recusarOferta.ts` | Recusa, escreve e envia |
| `src/app/api/orders/[token]/reject/route.ts` | Rota da recusa |
| `src/features/orders/components/RecusarOferta.tsx` | Botão e formulário |
| `src/features/orders/components/Campo.tsx` | Campo de formulário, antes só no pedido novo |

## Fora de escopo nesta fase

- Comentário livre para o fornecedor.
- Mudar itens, quantidades ou limites do pedido.
- Pedir a mesma condição a todos os fornecedores de uma vez.
