# Avaliação de fornecedor

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo (pedido em 08/12/2026) |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` (front + API + banco) |
| Branch | `feat/avaliacao-fornecedor` |
| sql_path | `supabase/migrations/20261209000100_avaliacao_fornecedor.sql` |
| Status | aprovado |

## Objetivo

Permitir que o restaurante avalie o fornecedor vencedor depois da data de entrega combinada e exibir
a média de avaliações de cada fornecedor no card da oferta (`OfertaCard.tsx`), como informação de
apoio ao dono, sem alterar o ranking pelo custo real.

## Regras de negócio

1. **Quem pode avaliar:** apenas o restaurante dono do pedido (conta de restaurante logada, via
   `exigirRestaurante` na página e `acaoDoPedido` / `buscarRestaurante` na API).
2. **Quando pode avaliar:** somente pedidos com compra aprovada (`approved_offer_id` preenchido) e
   **depois da data de entrega** (`hoje > dataEntrega`, no fuso de São Paulo). A data de entrega é a
   da oferta aprovada (com fallback para `purchase_requests.entrega_ate`, se ausente).
3. **Campos da avaliação:**
   - `estrelas`: número inteiro de `1` a `5` (obrigatório);
   - `chegouNoPrazo`: booleano (`true` / `false`, obrigatório);
   - `comentario`: texto livre opcional, até 500 caracteres (espaços nas pontas removidos; vazio é
     gravado como `null`).
4. **Uma avaliação por pedido:** garantida por restrição `unique (request_id)` no banco. Tentar
   avaliar o mesmo pedido novamente retorna `409`.
5. **Exibição no `OfertaCard`:** quando o fornecedor tiver ao menos uma avaliação, o card da oferta
   mostra a média de estrelas, o total de avaliações e o percentual de entregas no prazo.
6. **Ranking inalterado:** a nota do fornecedor é apenas informativa e não entra nos critérios de
   ordenação de `montarRanking` (`cotacoes.md`).

## Banco de dados

Nova tabela `supplier_reviews` (`supabase/migrations/20261209000100_avaliacao_fornecedor.sql`):

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `id` | uuid, PK | `gen_random_uuid()` |
| `request_id` | uuid, FK `purchase_requests` | único (`unique`), `on delete cascade` |
| `supplier_id` | uuid, FK `suppliers` | obrigatório, `on delete cascade` |
| `restaurant_id` | uuid, FK `restaurants` | obrigatório, `on delete cascade` |
| `estrelas` | int | obrigatório, `between 1 and 5` |
| `chegou_no_prazo` | boolean | obrigatório |
| `comentario` | text | opcional, até 500 caracteres |
| `created_at` | timestamptz | padrão `now()` |

- Índice em `supplier_id` para cálculo rápido da média por fornecedor.
- RLS ligado (`enable row level security`) e acesso concedido apenas para `service_role`.
- Script idempotente (`create table if not exists`, sem `drop table`).

## API

| Rota | Resposta |
| :--- | :--- |
| `POST /api/orders/{token}/review` com `{ estrelas, chegouNoPrazo, comentario? }` | `201` avaliação criada; `400` dados inválidos ou antes da data de entrega; `401` sem login de restaurante; `404` pedido não encontrado, de outro restaurante ou sem compra aprovada; `409` pedido já avaliado; `500` falha ao gravar |

## Telas

- **Página do pedido (`/orders/{token}`):** na seção de compra aprovada:
  - antes ou no dia da entrega: aviso informando que a avaliação será liberada após a data prevista;
  - depois da data de entrega (sem avaliação): formulário com seletor de 1 a 5 estrelas, opção "Chegou no prazo?" (Sim/Não) e campo opcional de comentário;
  - depois de avaliado: resumo somente leitura da avaliação enviada.
- **Card da oferta (`src/features/orders/components/OfertaCard.tsx`):** exibe a média do fornecedor
  (ex.: `4,5 (3 avaliações) · 100% no prazo`) abaixo do nome do fornecedor, quando houver ao menos
  uma avaliação.
- Segue o tema claro e escuro (`tema.md`), usando `bg-superficie`, `text-titulo`, `text-link` e
  `text-link-forte`, e layout responsivo para celular.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `supabase/migrations/20261209000100_avaliacao_fornecedor.sql` | Tabela `supplier_reviews`, índice e RLS |
| `src/features/reviews/types.ts` | Tipos de avaliação e média do fornecedor |
| `src/features/reviews/lib/avaliacaoSchema.ts` | Validação Zod do payload de avaliação |
| `src/features/reviews/lib/regras.ts` | Regra de liberação por data e cálculo de médias (funções puras) |
| `src/features/reviews/lib/buscarAvaliacoes.ts` | Consultas e gravação no Supabase (servidor) |
| `src/features/reviews/components/AvaliarFornecedor.tsx` | Formulário e visualização da avaliação do pedido |
| `src/app/api/orders/[token]/review/route.ts` | Rota `POST /api/orders/{token}/review` |
| `src/features/orders/lib/buscarPedido.ts` | Inclui `mediaFornecedor` nas ofertas e `avaliacaoFornecedor` no pedido |
| `src/features/orders/components/OfertaCard.tsx` | Exibe a média do fornecedor no card |
| `src/features/orders/components/PedidoResultado.tsx` | Exibe o bloco de avaliação na compra aprovada |

## Fora de escopo nesta fase

- Editar ou excluir uma avaliação já enviada.
- Usar a média de avaliações para ordenar ou filtrar o ranking.
- Exibir comentários individuais no card da oferta (apenas a média agregada aparece).
