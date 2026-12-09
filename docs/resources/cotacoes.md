# Cotações: modelo de dados, custo real e ranking

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (banco + lógica de servidor) |
| Branch | `feat/cotacoes` |
| sql_path | `supabase/migrations/20261206000000_cotacoes.sql` (a criar) |
| Status | aprovado |

## Objetivo

Guardar o que o restaurante quer comprar, os limites do dono e as ofertas recebidas, e
calcular qual oferta custa menos de verdade. É a base da extração de ofertas
(`extracao-ofertas.md`) e da negociação, que terá documento próprio.

O cálculo e o ranking são código comum, sem IA: a mesma entrada dá sempre o mesmo resultado.

## Regras de negócio

### Definidas pelo RN em 06/12/2026

O dono define quatro limites em cada pedido:

1. preço máximo por item, já entregue (D4);
2. prazo máximo de entrega;
3. formas de pagamento aceitas;
4. número máximo de rodadas de negociação.

### Aprovadas pelo RN em 06/12/2026

| # | Pergunta | Decisão | Motivo |
| :--- | :--- | :--- | :--- |
| D1 | Como comparar fornecedores que não vendem todos os itens? | Cada pedido tem uma só categoria, e só entra no ranking a oferta que cobre todos os itens | Comparar totais de listas diferentes dá resultado errado. Combinar fornecedores fica para depois |
| D2 | O que fazer quando a compra fica abaixo do pedido mínimo? | A oferta sai do ranking, e o sistema mostra quanto falta | O pedido não seria aceito como está, e o valor que falta serve para negociar |
| D3 | O prazo de pagamento entra no custo? | Não. Ele só desempata: com custo igual, ganha o prazo maior | Converter prazo em reais exige uma taxa de juros que ninguém definiu |
| D4 | O preço máximo por item inclui o frete? | Sim (revista no mesmo dia). O dono informa quanto aceita pagar por kg, litro ou unidade já entregue, e a comparação é pelo custo real do pedido inteiro | Na primeira versão, sem o frete, a oferta de menor custo real (R$ 260,00, com frete grátis) ficou fora do ranking e ganhou uma de R$ 280,00 |

## Modelo de dados

```
restaurants ─< purchase_requests ─< purchase_request_items
                      │                       │
suppliers ──────< quotes ─< offers ─< offer_items
```

### `purchase_requests`: pedido do restaurante, com os limites

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `restaurant_id` | uuid, FK `restaurants` | obrigatório |
| `categoria` | text | um valor do catálogo de categorias do onboarding (D1) |
| `entrega_ate` | date | limite 2 |
| `formas_pagamento` | text[] | limite 3, ao menos uma, do catálogo do onboarding |
| `max_rodadas` | int | limite 4, de 0 em diante; 0 significa não negociar |
| `status` | text | `aberto`, `encerrado` ou `cancelado` |
| `access_token` | uuid, único | link secreto do pedido (`pedidos.md`) |

### `purchase_request_items`: itens do pedido

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `request_id` | uuid, FK `purchase_requests` | apagado junto com o pedido |
| `produto` | text | obrigatório |
| `quantidade` | numeric(12,3) | maior que 0 |
| `unidade` | text | `kg`, `l` ou `un` |
| `preco_max` | numeric(12,2) | limite 1, em reais por `unidade` já entregue, maior que 0 |

### `quotes`: cotação de um pedido com um fornecedor

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `request_id` | uuid, FK `purchase_requests` | apagada junto com o pedido |
| `supplier_id` | uuid, FK `suppliers` | fornecedor com cotação não pode ser apagado, para manter o histórico |
| `status` | text | `aberta` ou `encerrada` |
| `enviada_em`, `erro_envio` | timestamptz, text | resultado do envio (`pedidos.md`) |

Há uma cotação por par `request_id` + `supplier_id`.

### `offers`: oferta do fornecedor

Cada linha é uma fotografia completa da oferta. Uma mudança gera outra linha, e vale a mais
recente da cotação.

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `quote_id` | uuid, FK `quotes` | apagada junto com a cotação |
| `whatsapp_message_id` | uuid, FK `whatsapp_messages.id` | mensagem de origem; opcional |
| `rodada` | int | 0 é a oferta inicial; N é a resposta à contraproposta N |
| `frete` | numeric(12,2) | nulo = não informado; 0 = grátis |
| `taxas` | numeric(12,2) | 0 quando não informadas |
| `pedido_minimo` | numeric(12,2) | nulo = usa o do cadastro do fornecedor |
| `data_entrega` | date | nulo = não informada |
| `formas_pagamento` | text[] | nulo = usa as do cadastro do fornecedor |
| `prazo_pagamento_dias` | int | nulo conta como 0 no desempate |
| `valida_ate` | date | nulo = sem validade informada |

Frete não informado nunca é tratado como grátis. Valores negativos são recusados pelo banco.

### `offer_items`: preço de cada item

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `offer_id` | uuid, FK `offers` | apagado junto com a oferta |
| `request_item_id` | uuid, FK `purchase_request_items` | um por oferta |
| `descricao` | text | como o fornecedor descreveu |
| `preco_embalagem` | numeric(12,2) | maior que 0 |
| `quantidade_embalagem` | numeric(12,3) | na `unidade` do item, maior que 0 |
| `fracionavel` | boolean | verdadeiro para venda a granel |

Exemplos: "caixa de 20 kg por 89,90" vira `89.90`, `20`, `false`. "4,80 o kg", a granel,
vira `4.80`, `1`, `true`.

### Convenções da migration

- Todas as tabelas têm `id` (uuid) e `created_at`; as que têm `status` também têm `updated_at`.
- RLS ligado e acesso só para a `service_role`, como em `whatsapp_messages`.
- `create table if not exists`, para o script poder rodar de novo. Nenhum `drop table`.
- Depende de `0001_init.sql` e `20261126000000_whatsapp_messages.sql`.

## Custo real

```
custo do item = preco_embalagem × embalagens necessárias
custo real    = soma dos itens + frete + taxas
```

- Embalagem fechada: arredonda para cima. Para 50 kg em caixas de 20 kg, são 3 caixas.
- Fracionável: usa a quantidade exata e arredonda o custo do item para o centavo mais próximo.
- As contas usam inteiros (centavos e milésimos de unidade), para não ter erro de ponto flutuante.
- Preço ou quantidade menor ou igual a zero, e frete, taxa ou pedido mínimo negativo, geram
  erro. Nunca viram um custo.
- Sem frete ou sem algum item, o custo real fica nulo.

## Elegibilidade

Só entra no ranking a oferta sem nenhum destes motivos. A avaliação devolve todos os que se
aplicam, porque a negociação vai usá-los.

| Motivo | Quando |
| :--- | :--- |
| `itens_faltando` | não cobre todos os itens do pedido (D1) |
| `frete_nao_informado` | `frete` nulo |
| `entrega_nao_informada` | `data_entrega` nula |
| `custo_acima_do_limite` | custo real maior que a soma de `preco_max` × `quantidade` dos itens (D4); informa quanto passa |
| `entrega_fora_do_prazo` | `data_entrega` depois de `entrega_ate` |
| `pagamento_incompativel` | nenhuma forma de pagamento em comum |
| `abaixo_do_pedido_minimo` | soma dos itens, sem frete e taxas, menor que o pedido mínimo (D2); informa quanto falta |
| `oferta_vencida` | `valida_ate` antes de hoje |

Valor igual ao limite é aceito.

## Ranking

1. Menor custo real.
2. Empate: maior prazo de pagamento (D3).
3. Empate: entrega mais cedo.
4. Empate: oferta recebida primeiro.

### Exemplo

Pedido: 50 kg de tomate, com máximo de R$ 6,00 por kg já entregue: limite de R$ 300,00.

| Oferta | Preço por kg | Itens | Frete | Custo real | Resultado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A: caixa de 20 kg por 89,90 | 4,495 | 3 × 89,90 = 269,70 | 25,00 | 294,70 | 2º |
| B: a granel, 4,80 o kg | 4,80 | 50 × 4,80 = 240,00 | 40,00 | 280,00 | 1º |
| C: caixa de 10 kg por 42,00, pedido mínimo de 300,00 | 4,20 | 5 × 42,00 = 210,00 | 0,00 | 210,00 | fora: faltam 90,00 |

A oferta A tem preço por kg menor que a B, mas custa mais: sobram 10 kg da terceira caixa.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `supabase/migrations/20261206000000_cotacoes.sql` | Tabelas, restrições e permissões |
| `src/features/cotacoes/types.ts` | Tipos de pedido, oferta e avaliação |
| `src/features/cotacoes/lib/custoReal.ts` | Cálculo do custo real |
| `src/features/cotacoes/lib/elegibilidade.ts` | Motivos que tiram a oferta do ranking |
| `src/features/cotacoes/lib/ranking.ts` | Ordenação das ofertas |
| `src/features/cotacoes/lib/*.test.ts` | Testes, com 100% de cobertura (`docs/best-practices.md`, seção 4) |

Nova `devDependency`: `@vitest/coverage-v8`, para medir a cobertura. As funções são puras e
recebem a data de hoje como parâmetro.

## Dependências de outras frentes

- **Produto e back-end (Ana):** a tela e a API para criar o pedido entram nesta mesma entrega
  (`pedidos.md`), por decisão do RN em 06/12/2026.

## Fora de escopo nesta fase

- Cruzar dias de entrega do fornecedor e de recebimento do restaurante.
- Contrapropostas, aprovação do dono e fechamento do pedido.
- Dividir um pedido entre fornecedores e comparar marca ou qualidade.
