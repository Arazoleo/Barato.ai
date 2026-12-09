# Copiloto de preço no novo pedido

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/convite-no-pedido` |
| sql_path | não se aplica |
| Status | aprovado |

## Objetivo

Avisar o dono, antes de enviar, quando o preço máximo não deve dar certo. Com o limite abaixo do mercado, a oferta
cai em "Fora do ranking" e a negociação começa perdida (aconteceu no ensaio de 09/12/2026).

## Como funciona

1. Ao digitar o produto, a tela pede a faixa de preço dele na unidade escolhida (`GET /api/prices`).
2. A faixa vem das ofertas completas que o agente já leu, em todos os pedidos: a última de cada cotação, até 500.
   O preço é por unidade **já entregue**, com a parte do item no frete e nas taxas, como o limite do pedido.
3. Os nomes combinam quando um cabe no outro: "frango" acha "peito de frango", e "tomate italiano" acha "tomate".
   Acento, plural e palavras como "de" não contam.
4. A tela mostra mínimo, máximo e o preço do meio numa barra, com o limite do dono:

| Limite | Aviso |
| :--- | :--- |
| Abaixo do mínimo | Vermelho: a oferta deve ficar fora do ranking |
| Abaixo do preço do meio | Laranja: só os mais baratos devem caber |
| Do preço do meio para cima | Verde |

5. "Usar R$ X" preenche o limite com o preço do meio. O dono decide; nada muda sozinho.

## Privacidade

- Só aparece com ofertas de pelo menos **dois fornecedores**, para não mostrar o preço de um só.
- A resposta tem só mínimo, preço do meio, máximo e quantas cotações. Sem nomes de fornecedor ou restaurante.
- Exige conta de restaurante.

## API

`GET /api/prices?produto=&unidade=`: `200 { faixa }`, com `faixa` nula quando há pouca informação; `400` produto ou
unidade inválidos; `401` sem conta de restaurante; `500` falha no banco. As amostras ficam em cache por 5 minutos.

## Limites conhecidos

- Os dados são só os da plataforma: com poucos pedidos, a faixa não aparece.
- Produtos com nomes muito diferentes ("sobrecoxa" e "coxa e sobrecoxa") podem não se achar.

## Arquivos

| Arquivo | Papel |
| :--- | :--- |
| `src/features/prices/lib/precoJusto.ts` | Amostras, faixa e aviso |
| `src/features/prices/lib/buscarAmostras.ts` | Leitura das ofertas e cache |
| `src/app/api/prices/route.ts` | Rota |
| `src/features/prices/components/PrecoJusto.tsx` | Barra e aviso no item do pedido |
