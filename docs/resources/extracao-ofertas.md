# Extração de ofertas com IA (Gemini)

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (lógica de servidor + banco) |
| Branch | `feat/cotacoes` |
| sql_path | `supabase/migrations/20261206000100_offer_extractions.sql` |
| Status | aprovado |

## Objetivo

Transformar a resposta do fornecedor (texto, áudio, foto ou PDF) em uma oferta padronizada,
gravada em `offers` e `offer_items` (`cotacoes.md`).

A IA só lê e copia o que o fornecedor informou. Conversão de unidade, datas, custo real e
decisões ficam no código.

## Fluxo

```
handleMessage (WhatsApp) grava a mensagem e a mídia
  → a mensagem tem supplier_id?        não: não extrai
  → acha a cotação aberta e já enviada ao fornecedor
  → Gemini devolve JSON
  → Zod valida; o código converte unidades e datas
  → grava a extração e, se houver oferta, uma nova linha em offers
  → responde ao fornecedor (conversa.md)
```

A extração nunca impede a resposta ao fornecedor: qualquer erro é registrado e o fluxo segue.

### Qual cotação

| Cotações abertas do fornecedor | Resultado |
| :--- | :--- |
| Nenhuma | não extrai |
| Uma | extrai para ela |
| Mais de uma | a da mensagem marcada; sem marcação, `revisao`, e o bot pergunta de qual ele fala (`conversa.md`) |

## Provedor

Decisão do RN em 06/12/2026: Gemini, com chave do free tier.

- **Modelo:** `gemini-3.5-flash-lite`. Em 06/12/2026, extraiu certo uma oferta fictícia em
  texto, PDF, imagem e áudio WAV, entre 1,2 s e 2,2 s. No mesmo dia, o `gemini-3.8-flash`
  respondeu 503 por alta demanda depois de 107 s.
- **Chamada:** REST com `fetch`, como em `evolution.ts`, sem dependência nova.
- **Limite de uso:** 15 chamadas por minuto no free tier (medido em 06/12/2026).
- **Falhas:** timeout de 30 s por tentativa e até 3 tentativas, só para timeout, erro de rede,
  `429` e `5xx`. A espera é de 2 s e 4 s, ou a que o Gemini pedir no `429`, até 60 s. Depois
  disso, a extração fica como `falha`.
- **Variável:** `GOOGLE_GENERATIVE_AI_API_KEY`, só no servidor (`server-only`).

Os quatro formatos usam o mesmo caminho, porque o modelo lê todos. Por isso não há um
*Strategy* por formato, como sugere o `docs/best-practices.md`: só muda como o arquivo é anexado.

## Privacidade e segurança

1. **Só dados fictícios no free tier.** O Google pode usar o conteúdo enviado para melhorar
   seus produtos, com revisão humana, e os
   [termos](https://ai.google.dev/gemini-api/terms) pedem para não enviar dados pessoais ou
   confidenciais. Antes de usar com fornecedores reais, é preciso migrar para o plano pago.
2. O prompt leva as mensagens da cotação, dos dois lados, a oferta registrada e os itens do
   pedido (produto, quantidade e unidade). Não leva nome, telefone ou CNPJ dos cadastros.
3. **Os limites do dono nunca vão para a IA**, nem o preço máximo.
4. A mensagem do fornecedor é tratada como dado, nunca como instrução. O modelo não tem
   ferramentas, e a resposta só é aceita no formato definido.

## O que a IA devolve

| Campo | Conteúdo |
| :--- | :--- |
| `tipo` | `oferta` ou `sem_oferta` (ex.: "bom dia, já te respondo") |
| `itens[]` | número do item no pedido, descrição, preço da embalagem, quantidade, unidade (`kg`, `g`, `l`, `ml`, `un`, `duzia`, `outra`), se é fracionável e o trecho em que o fornecedor disse o tamanho da embalagem (`embalagem_dita`) |
| `frete`, `taxas`, `pedido_minimo` | valores em reais |
| `entrega` | uma data, um dia da semana ou um número de dias |
| `formas_pagamento`, `prazo_pagamento_dias` | formas do catálogo do onboarding e prazo em dias |
| `valida_ate` | data de validade |
| `duvidas[]` | o que está ambíguo ou ilegível |

O que o fornecedor não informou vem nulo. A IA não deve completar nem estimar valores.

## O que o código faz

- **Unidades:** `g` → `kg`, `ml` → `l`, `duzia` → 12 `un`. Unidade `outra`, ou incompatível
  com a do pedido, vai para `revisao`.
- **Datas:** usam o dia da mensagem no fuso `America/Sao_Paulo`. Dia da semana é a próxima
  ocorrência; "terça", dito numa terça, é a da semana seguinte.
- **Complemento:** se já existe oferta na cotação, os campos informados substituem os
  anteriores e os demais são mantidos. Assim, "o frete é 25" completa a oferta sem apagar preços.
  A junção é feita no banco (`save_offer_extraction`), com a cotação travada, porque o
  fornecedor costuma mandar várias mensagens seguidas, processadas ao mesmo tempo.
- **Rodada:** número de contrapropostas já enviadas ao fornecedor (`negociacao.md`).
- **Arquivos:** aceita JPEG, PNG, WebP, OGG, MP3, WAV e PDF de até 10 MB. Os demais vão para
  `revisao`.

## Banco: `offer_extractions`

Uma linha por lote de mensagens (`conversa.md`), para saber o que a IA leu e o que falhou.

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `whatsapp_message_id` | uuid, FK `whatsapp_messages.id` | único; a mesma mensagem não gera duas ofertas |
| `quote_id` | uuid, FK `quotes` | nulo quando há mais de uma cotação aberta |
| `status` | text | `oferta`, `sem_oferta`, `revisao` ou `falha` |
| `motivo` | text | obrigatório em `revisao` e `falha` |
| `resultado` | jsonb | resposta da IA |
| `modelo` | text | modelo usado |

Vale a mesma convenção de `cotacoes.md`: `id`, `created_at`, RLS ligado e acesso só para a
`service_role`.

Vão para `revisao`, sem gravar oferta: cotação ambígua, dúvida apontada pela IA, embalagem sem tamanho informado, duas opções
para o mesmo item, preço que muda conforme o pagamento, unidade incompatível, arquivo não
aceito e valor inválido. A tela do pedido avisa quando a última
resposta de um fornecedor não pôde ser lida. Com cotação ambígua, o registro fica só na tabela.

Oferta incompleta, como uma sem frete, **não** vai para `revisao`: é gravada, e a
elegibilidade de `cotacoes.md` aponta o que falta.

## Arquivos previstos

| Arquivo | Papel |
| :--- | :--- |
| `supabase/migrations/20261206000100_offer_extractions.sql` | Tabela de extrações |
| `src/lib/gemini.ts` | Cliente do Gemini, com timeout e novas tentativas; também servirá à negociação |
| `src/features/extraction/lib/ofertaSchema.ts` | Schema da resposta da IA (Zod) |
| `src/features/extraction/lib/normalizarOferta.ts` | Unidades, datas e casos de revisão (funções puras) |
| `src/features/extraction/lib/lerOferta.ts` | Instruções para a IA e envio da mensagem |
| `src/features/extraction/lib/cotacoesAbertas.ts` | Cotações abertas do fornecedor |
| `src/features/extraction/lib/extrairOferta.ts` | Orquestra o fluxo |
| `src/features/extraction/evaluation/` | Mensagens fictícias avaliadas com o Gemini real, fora do CI |

Alterações em arquivos existentes: `.env.example` (nova variável) e
`src/features/whatsapp/lib/handle-message.ts` (chamada da extração).

## Dependências de outras frentes

- **Canais de mensagem (Miguel):** a chamada em `handle-message.ts` entra nesta entrega, por
  decisão do RN em 06/12/2026, e Miguel revisa no PR. Se o download da mídia falhar, o bot pede para enviar de novo
  (TD-22).

## Fora de escopo nesta fase

- Respostas por e-mail, que ainda não tem integração.
- Planilhas, documentos do Word e vídeos.
- Reprocessar automaticamente as extrações com `falha`.
