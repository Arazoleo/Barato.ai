# Pedidos: tela, busca de fornecedores e envio das cotações

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API + banco) |
| Branch | `feat/cotacoes` |
| sql_path | `supabase/migrations/20261206000000_cotacoes.sql` |
| Status | aprovado |

## Objetivo

Ligar as pontas: o restaurante cria o pedido, os fornecedores certos recebem a cotação pelo
WhatsApp, as respostas viram ofertas (`extracao-ofertas.md`) e o dono vê o ranking pelo custo
real (`cotacoes.md`).

A tela é da frente Produto e back-end, e o envio, da frente Canais de mensagem. Em
06/12/2026, o RN decidiu fazer as duas partes nesta entrega. Ana e Miguel revisam no PR.

## Fluxo

```
/pedidos/novo → POST /api/pedidos
  → acha o restaurante pelo CNPJ
  → create_purchase_request (banco): grava pedido, itens e uma cotação por fornecedor
  → envia a cotação pelo WhatsApp
/pedidos/{token}: ranking, ofertas fora do ranking e situação de cada fornecedor
```

## Acesso (decisão do RN em 06/12/2026)

Não há login. O restaurante informa o CNPJ cadastrado e recebe um link com um token aleatório
(`purchase_requests.access_token`). Quem tem o link vê e encerra o pedido.

CNPJ é público: qualquer pessoa pode criar um pedido em nome de um restaurante cadastrado e
disparar mensagens. **Serve só para demonstração com dados fictícios** (TD-23). As páginas de
pedido não são indexadas e não enviam o link a outros sites.

## Busca de fornecedores

Recebe a cotação o fornecedor cadastrado que:

1. vende a categoria do pedido (`categorias`);
2. atende a UF do restaurante (`regioes_atende`);
3. aceita contato por WhatsApp (`canais`).

Forma de pagamento e dia de entrega não filtram nesta etapa: são avaliados na oferta.

## Mensagem ao fornecedor

Texto fixo, sem IA: itens com quantidade, bairro e cidade da entrega, data limite, formas de
pagamento aceitas e o que responder. **Não leva o preço máximo**, nem nome ou CNPJ do
restaurante.

Cada cotação guarda `enviada_em` ou `erro_envio`. Se o envio falhar, o pedido continua criado
e a tela oferece "Tentar enviar de novo", só para as cotações não enviadas.

## API

| Rota | Resposta |
| :--- | :--- |
| `POST /api/pedidos` | `201 { token }`; `400` dados inválidos; `404` CNPJ não cadastrado; `500` falha ao gravar |
| `POST /api/pedidos/{token}/reenviar` | `200`; `404` se o pedido não existe ou foi encerrado sem compra. Depois da aprovação, reenvia os avisos finais |
| `POST /api/pedidos/{token}/aprovar` | ver `negociacao.md` |
| `POST /api/pedidos/{token}/encerrar` | `200`; `404` se o pedido não existe ou não está aberto |

Encerrar fecha o pedido e as cotações. Isso importa porque um fornecedor com duas cotações
abertas tem a resposta enviada para revisão.

## Telas

- **Novo pedido:** preenchimento opcional pela lista do dono (`pedido-inteligente.md`), CNPJ, categoria, itens (produto, quantidade, unidade e preço máximo já entregue), data
  limite, formas de pagamento e número máximo de rodadas. No topo, o link "Voltar ao início"
  leva à tela inicial (`/`), com o mesmo visual do botão `ghost` (mudança pedida por Pedro em
  06/12/2026, branch `feat/navegacao-voltar`). As formas de pagamento ficam num grupo
  `role="group"` com `aria-labelledby` (técnica ARIA17 da WCAG), no lugar de
  `fieldset`/`legend`: o avaliador AMAWeb acusava o `fieldset` como "sem descrição" mesmo com
  o `legend` correto. Para leitores de tela, o resultado é o mesmo.
- **Pedido:** ranking com a conta do custo real, ofertas fora do ranking com os motivos e
  situação de cada fornecedor. Atualiza sozinha a cada 10 segundos enquanto o pedido está aberto.
- **Tela inicial:** novo botão "Pedir cotação" (`homescreen.md`).

## Arquivos

| Arquivo | Papel |
| :--- | :--- |
| `src/app/pedidos/novo/page.tsx`, `src/app/pedidos/[token]/page.tsx` | Páginas |
| `src/app/api/pedidos/**/route.ts` | Rotas da API |
| `src/features/pedidos/components/` | Formulário, resultado e ações |
| `src/features/pedidos/lib/pedidoSchema.ts` | Validação (Zod) |
| `src/features/pedidos/lib/mensagemCotacao.ts` | Texto da cotação e número do WhatsApp |
| `src/features/pedidos/lib/enviarCotacoes.ts` | Envio e registro do resultado |
| `src/features/pedidos/lib/buscarPedido.ts` | Carrega o pedido e monta o ranking |

As categorias e formas de pagamento vêm do onboarding, sem repetir as listas.

## Fora de escopo nesta fase

- Login (TD-23).
- Cotação por e-mail.
