# Radar de demanda

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo |
| RT | Leonardo Arazo |
| Repositórios afetados | `Barato.ai` (front, API e banco) |
| Branch | `feat/radar-demanda` |
| sql_path | `supabase/migrations/20261209000300_radar_demanda.sql` |
| Status | implementado (falta rodar o SQL no Supabase do grupo) |

## Objetivo

Hoje o fornecedor só espera cotações. O radar dá a ele um motivo para abrir o Barato.ai: ver o que os restaurantes
da região vão precisar e mandar propostas. Pedido por Leonardo em 09/12/2026, com as decisões abaixo aprovadas por ele.

## Decisões (Leonardo, 09/12/2026)

1. O fornecedor só vê o nome, o bairro e as necessidades do restaurante que respondeu **"sim" a "Gostaria de receber
   ofertas e promoções?"** (`restaurants.receber_ofertas`). Os outros entram no mapa e nos números só como bairro,
   sem nome, sem endereço e sem nenhum dado que identifique.
2. O bot **nunca** escreve para restaurantes de fora do Barato.ai. O fornecedor os vê na lista (dados abertos da
   Receita, como em `busca-fornecedores.md`) e, se quiser, chama pelo WhatsApp dele.
3. Tabela nova no banco: Leonardo roda o SQL antes da publicação.

## Restaurante: "E aí, vai precisar de quê?"

No painel do restaurante (`painel.md`), um card de conversa pergunta: *"E aí, {nome}! Vai precisar de quê essa
semana?"*. O dono escreve do jeito dele ("uns 30 kg de tomate e queijo pra sexta").

- A IA lê o texto com a mesma leitura do pedido inteligente (`lerLista`, `pedido-inteligente.md`), mas aceita itens
  de **várias categorias**. A quantidade total é calculada pelo código, como no pedido (`montarItem`).
- Cada item vira uma **necessidade** (`restaurant_needs`): produto, categoria, quantidade e unidade (quando ditas) e
  "precisa até" (quando dito).
- O bot responde com o que anotou e quem vai ver: com `receber_ofertas`, "os fornecedores da região já podem te
  mandar propostas"; sem, "aparece só o seu bairro, sem o seu nome".
- O card tem a chave **"Receber propostas de fornecedores"**, que muda `receber_ofertas`.
- O dono tira uma necessidade com o "x" ("já comprei").
- Vale enquanto "precisa até" não passou; sem data, por 7 dias. Até 20 ativas por restaurante.
- Texto de até 1.000 caracteres. A IA nunca grava nada sem o dono ter enviado o texto.
- **Propostas recebidas** aparecem no card, com o nome do fornecedor, a mensagem e o botão "Responder no WhatsApp"
  (link `wa.me` para o telefone do fornecedor). Também chegam no sino (`notificacoes.md`, tipo `proposta`).

## Fornecedor: aba "Radar"

Nova página `/radar`, só para fornecedores, no menu ao lado de "Painel". Mostra a demanda ativa dos restaurantes do
Barato.ai na **mesma UF** do fornecedor.

- **Mapa de calor** (MapLibre, tema escuro), com a demanda por bairro. A posição é a do **bairro**, nunca a do
  endereço: o navegador localiza o bairro (Esri, como em `busca-fornecedores.md`) e espalha os pontos um pouco.
  Restaurantes com nome têm pino laranja; os de fora do Barato.ai, pino cinza.
- **Números**: restaurantes com necessidade, itens pedidos, e quantos são das categorias do fornecedor.
- **Em alta**: produtos mais pedidos (nomes juntados com `palavras`, de `copiloto-preco.md`), com quantos
  restaurantes e a soma por unidade. Destaque nos das categorias do fornecedor.
- **Análise da IA**: o Gemini escreve até 3 observações a partir dos números agregados (sem nomes de restaurante).
  Todo número do texto precisa estar nos fatos enviados; senão, ou se a IA falhar, entram observações fixas feitas
  pelo código. Fica em cache por 30 minutos para os mesmos números.
- **Restaurantes que precisam**: só os com `receber_ofertas`, com nome, bairro, cidade e necessidades, e se o
  fornecedor já atendeu esse restaurante alguma vez. Botão **"Enviar proposta"** abre um modal com a mensagem.
  - **"Escrever com IA"** pede ao Gemini um rascunho a partir das necessidades e das categorias do fornecedor. Os
    números do rascunho precisam estar nos fatos; senão, entra um texto fixo. O fornecedor edita antes de enviar.
  - Mensagem de 10 a 600 caracteres, sem links. Uma proposta por restaurante a cada 24 horas.
- **Fora do Barato.ai**: restaurantes ativos da cidade do fornecedor na Receita (CNAE 5611-2/01, 5611-2/03,
  5611-2/04 e 5611-2/05), sem MEI e sem empresário individual, e que não têm cadastro. Mostra nome, bairro e
  telefone; com celular, o botão "Chamar no WhatsApp" abre o WhatsApp **do fornecedor** com um texto pronto. O
  Barato.ai não envia nada.

## Cotar com o agente (Leonardo, 09/12/2026, branch `feat/proposta-vira-cotacao`)

Na proposta recebida, o botão **"Cotar com o agente"** leva a proposta para o fluxo normal de cotação
(`pedidos.md`, `negociacao.md`):

- Abre `/orders/new?proposta={id}` com a categoria e os itens já preenchidos: as necessidades ativas do restaurante na
  primeira categoria do fornecedor que tenha necessidade (até 30 itens). O dono confere e preenche o preço máximo, a
  data e o pagamento, com o copiloto de preço (`copiloto-preco.md`).
- Ao enviar, a cotação vai **só para o fornecedor da proposta** (ajuste pedido por Leonardo em 09/12/2026, branch
  `fix/cotar-so-com-fornecedor`): o servidor cria o pedido, tira os fornecedores que a busca por região incluiu
  (ainda sem mensagem) e manda a cotação para ele com a regra do convite (`aceitarConvite`, `convite-pedido.md`),
  mesmo que ele esteja fora da busca por região. Sem mandar se o telefone estiver em mais de um cadastro.
- A proposta só vale para o restaurante que a recebeu. Proposta de outro restaurante ou inexistente: o formulário
  abre em branco e o envio com essa proposta responde 404, sem criar pedido.
- O WhatsApp do fornecedor continua como segunda opção ("Responder no WhatsApp").

## API

| Rota | Quem | O que faz |
| :--- | :--- | :--- |
| `GET /api/needs` | restaurante | Necessidades ativas, propostas recebidas e `receber_ofertas` |
| `POST /api/needs` | restaurante | `{ texto }` → IA lê e grava; 400 texto inválido, 422 nada para comprar, 502 IA falhou |
| `DELETE /api/needs/[id]` | restaurante dono | Tira a necessidade |
| `PATCH /api/needs/visibility` | restaurante | `{ receberOfertas }` |
| `GET /api/radar/analysis` | fornecedor | Observações da IA ou fixas |
| `GET /api/radar/prospects` | fornecedor | Restaurantes da Receita fora do Barato.ai (cache de 24 h) |
| `POST /api/radar/proposals` | fornecedor | `{ restaurantId, mensagem }`; 409 se já enviou nas últimas 24 h; 404 se o restaurante não recebe propostas ou não tem necessidade ativa |
| `POST /api/orders` | restaurante | Aceita `propostaId` opcional: garante o fornecedor da proposta no pedido |
| `POST /api/radar/proposals/draft` | fornecedor | `{ restaurantId }` → rascunho da IA ou texto fixo |

Sem login: 401. Conta do outro tipo: 401.

## Banco

`supabase/migrations/20261209000300_radar_demanda.sql`, idempotente, só `service_role` acessa (RLS ligado sem
políticas):

- `restaurant_needs`: `id`, `restaurant_id`, `produto`, `categoria`, `quantidade`, `unidade` (`kg`, `l` ou `un`),
  `precisa_ate`, `created_at`.
- `supplier_proposals`: `id`, `supplier_id`, `restaurant_id`, `mensagem` (até 600), `created_at`.

## IA e dados

Gemini no free tier (`provedor-ia`). Vão para a IA: o texto do dono (como no pedido inteligente), números agregados
sem nomes e, no rascunho, o nome fantasia e o bairro do restaurante que aceitou receber ofertas. Telefones e
endereços nunca vão.

## Implementação

- Regras: `src/features/demand/lib/` (`necessidades.ts`, `demanda.ts`, `analisarDemanda.ts`, `propostas.ts`,
  `buscarRadar.ts`, `necessidadesDoRestaurante.ts`, `texto.ts`).
- Telas: `PergunteNecessidade.tsx` (painel do restaurante), `RadarDemanda.tsx`, `EnviarProposta.tsx` e
  `mapaDeCalor.ts`; página `src/app/(private)/radar/page.tsx`.
- Reaproveitado: `lerLista` e `montarItem` (pedido inteligente), `palavras` (copiloto), `buscarEmpresas` (a busca da
  Receita, agora por CNAE), `localizarTodos`, os balões do chat de cadastro e o `Modal`. A checagem de números de
  `respostaSegura` virou `soNumerosDosFatos`, usada pela conversa e pelo radar. O link `wa.me` virou `linkDoWhatsApp`.
- Sem as tabelas (SQL ainda não rodado), o card do restaurante some e o sino segue só com as cotações. A página
  `/radar` precisa das tabelas.

## Fora de escopo

- Perguntar pelo WhatsApp: o número do agente é o mesmo do restaurante.
- E-mail para o restaurante quando chega proposta.
