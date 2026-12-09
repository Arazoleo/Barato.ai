# Painel e pedidos ao vivo

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo (pedido em 08/12/2026); Ana revisa no PR |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/conta-painel-mapa` |
| sql_path | (usa a da conta: `supabase/migrations/20261209000000_conta.sql`) |
| Status | aprovado |

## Painel do restaurante (`/dashboard`)

- Números dos pedidos **em aberto**: pedidos, fornecedores contatados, ofertas recebidas e pedidos
  esperando a decisão do dono (com oferta dentro dos limites).
- Lista dos 50 pedidos mais recentes, com filtro: em aberto, comprados e encerrados. Cada um mostra
  quantos fornecedores foram contatados, quantos responderam e quantas ofertas chegaram.
- Pedido comprado mostra quanto ficou abaixo do limite do dono. É a comparação com o limite, não com
  a primeira oferta do fornecedor.
- "Pedir de novo" abre um pedido novo com os mesmos itens, categoria e pagamento, sem a data.

## Painel do fornecedor (`/dashboard`)

Cotações que ele recebeu, com itens, cidade, prazo e situação: esperando a sua resposta, em
negociação, oferta enviada, venda fechada ou encerrada. Não mostra o restaurante, o preço máximo nem
os concorrentes.

## Pedido ao vivo (`/orders/{token}`)

- **O que fazer agora:** faixa no topo do pedido aberto (`proximoPasso.ts`): convidar fornecedores, escolher uma oferta,
  decidir sobre uma fora dos limites, reenviar a mensagem (com o motivo da falha), conferir uma resposta ou só esperar.
- **Ao vivo:** o agente no centro e os fornecedores em volta, com a situação de cada um, e os
  números de contatados, respostas, ofertas e negociações.
- **Conversas:** mensagens do bot e do fornecedor em cada cotação, só para leitura.
- "Lendo a resposta" aparece enquanto há mensagem do fornecedor em processamento.

Com pedido em aberto, as telas se atualizam a cada 5 segundos, e param com a aba escondida. Os
números contam o que está no banco; nada é simulado. "Responderam" conta quem mandou mensagem ou
tem oferta.

## Conversas (`/conversations`)

Todas as conversas dos pedidos do restaurante, da mais recente para a mais antiga, com o fornecedor, a categoria e
se o pedido está aberto. Só leitura: quem fala com o fornecedor é o agente.

## Próximas etapas

| Entrega | O que tem |
| :--- | :--- |
| Economia da negociação | Diferença entre a primeira oferta e a compra, por pedido e no mês |
| Edição do cadastro | Dados do restaurante e do fornecedor |
| Recuperação de senha | Depende de um serviço de e-mail |

## Necessidades da semana (09/12/2026, branch `feat/radar-demanda`)

O painel do restaurante tem o card "O que você vai precisar", em que o bot pergunta o que ele vai comprar e mostra as
propostas dos fornecedores. O fornecedor ganha a página **Radar** no menu. Regras em `radar-demanda.md`.
