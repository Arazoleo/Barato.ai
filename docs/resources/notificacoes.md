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
| Restaurante | Nova melhor oferta (1º lugar no ranking), oferta chegou, oferta atualizada, fornecedor não consegue melhorar, resposta que o agente não leu e mensagem não enviada |
| Fornecedor | Cotação nova, pedido de condição melhor e venda fechada. Não citam o nome do restaurante |

- O sino mostra quantas são novas. Quando chega uma, o aviso aparece em qualquer página por 8 segundos.
- `/notifications` lista as 50 mais recentes, destaca as novas (chegadas após `notificacoes_vistas_em`), oferece filtros por categoria e marca todas como vistas.
- Consulta a cada 5 segundos, e para com a aba escondida.
- **Aviso por e-mail (nova melhor oferta):** quando uma oferta completa assume o 1º lugar no ranking de um pedido aberto, o sistema envia um e-mail HTML ao e-mail comercial do restaurante (`restaurants.email`) com o fornecedor, o custo real, a economia em relação ao limite, entrega, pagamento e link direto para `/orders/{token}`.
  - Cada oferta gera no máximo um e-mail (`purchase_requests.melhor_oferta_notificada_id`).
  - O restaurante pode ligar ou desligar o envio por e-mail em `/notifications` (`restaurants.notificar_email`, ligado por padrão).
  - Envio via API HTTP do Resend (`RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` no `.env`). Sem essas variáveis configuradas, ou em caso de falha ou demora de mais de 5 segundos no provedor, o erro é apenas registrado no log e o atendimento do WhatsApp segue normalmente.

## Como funciona

Os avisos da lista são montados a partir das 100 cotações mais recentes. O banco guarda:

- `notificacoes_vistas_em` em `restaurants` e `suppliers`;
- `notificar_email` em `restaurants` (padrão `true`);
- `melhor_oferta_notificada_id` em `purchase_requests` (`supabase/migrations/20261209000200_notificacoes_email.sql`).

| Rota | Resposta |
| :--- | :--- |
| `GET /api/notifications` | `200 { novas, ultima }`; `401` sem login |
| `POST /api/notifications/seen` | `200`; `401` sem login |
| `PATCH /api/notifications/preferences` com `{ notificarEmail }` | `200 { notificarEmail }`; `400` dados inválidos; `401` sem conta de restaurante |
| `POST /api/notifications/test-email` | `200 { ok: true, para }` envia um e-mail de exemplo ao e-mail do restaurante; `401` sem conta de restaurante; `503` provedor não configurado; `502` falha no provedor |

## Propostas do radar (09/12/2026, branch `feat/radar-demanda`)

O restaurante recebe o aviso "{fornecedor} mandou uma proposta para você" (tipo `proposta`), que leva ao card de
necessidades do painel. Regras em `radar-demanda.md`. Se a tabela `supplier_proposals` não existir, o sino mostra só
os avisos das cotações.
