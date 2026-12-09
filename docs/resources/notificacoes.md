# Notificações

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo (pedido em 08/12/2026); Ana revisa no PR |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API + banco) |
| Branch | `feat/conta-painel-mapa` |
| sql_path | `supabase/migrations/20261209000000_conta.sql` |
| Status | aprovado |

## Regras

| Conta | Avisos |
| :--- | :--- |
| Restaurante | Oferta chegou, oferta atualizada, fornecedor não consegue melhorar, resposta que o agente não leu e mensagem não enviada |
| Fornecedor | Cotação nova, pedido de condição melhor e venda fechada. Não citam o nome do restaurante |

- O sino mostra quantas são novas. Quando chega uma, o aviso aparece em qualquer página por 8 segundos.
- `/notifications` lista as 50 mais recentes e marca todas como vistas.
- Consulta a cada 5 segundos, e para com a aba escondida. Não há aviso com o site fechado.

## Como funciona

Os avisos são montados a partir das 100 cotações mais recentes; o bot não grava nada a mais. O banco só guarda
`notificacoes_vistas_em` em `restaurants` e `suppliers`.

| Rota | Resposta |
| :--- | :--- |
| `GET /api/notifications` | `200 { novas, ultima }`; `401` sem login |
| `POST /api/notifications/seen` | `200`; `401` sem login |
