# Integração com WhatsApp (Evolution API)

| Campo | Valor |
| :--- | :--- |
| RN | Miguel Rangel |
| RT | Miguel Rangel |
| Repositórios afetados | `Barato.ai` (API + banco) |
| sql_path | `supabase/migrations/20261126000000_whatsapp_messages.sql`, `supabase/migrations/20261202000000_whatsapp_messages_remetente.sql` |
| Status | implementado |

## Objetivo

Receber as mensagens de WhatsApp enviadas ao número do Barato.ai, guardar cada uma
no Supabase ligada a quem a enviou (fornecedor ou restaurante) e responder. É a base
do canal que o agente de cotações vai usar para conversar com os fornecedores.

## Arquitetura

```
WhatsApp
  → Evolution API (Docker, instância configurada em EVOLUTION_INSTANCE)
    → POST /api/webhooks/evolution        (Route Handler do Next.js, lado servidor)
      → Supabase (service_role)           (whatsapp_messages + bucket whatsapp-media)
      → Evolution API /message/sendText   (resposta para o mesmo remoteJid)
```

## Webhook `POST /api/webhooks/evolution`

Arquivo: `src/app/api/webhooks/evolution/route.ts`.

- Exige o header `x-webhook-secret` igual a `EVOLUTION_WEBHOOK_SECRET`. Sem ele, ou com
  outro valor, responde `401`.
- Só processa o evento `messages.upsert`; a Evolution também pode mandar `MESSAGES_UPSERT`.
  Outros eventos recebem `200` e são ignorados.
- Ignora mensagens do próprio número (`fromMe`), de grupos (`@g.us`) e de status
  (`status@broadcast`). Sem o filtro de `fromMe`, o bot responderia às próprias mensagens
  em loop.
- Responde `200` na hora e processa a mensagem depois da resposta, com `after()`, para a
  Evolution não ficar esperando. Erros do processamento vão para o log do servidor.

## Processamento

Arquivo: `src/features/whatsapp/lib/handle-message.ts`.

1. Extrai o texto (ou a legenda) e a mídia: imagem, áudio ou documento.
2. Busca o remetente pelo telefone (seção "Mudança: vínculo com quem enviou").
3. Grava em `whatsapp_messages` com upsert por `message_id`. Se a Evolution reenviar o
   mesmo evento, a mensagem não é processada de novo.
4. Se houver mídia, baixa o arquivo pela Evolution (`/chat/getBase64FromMediaMessage`) e
   salva no bucket privado `whatsapp-media` como `<message_id>.<extensão>`.
5. Responde "Recebi sua mensagem de <tipo>" pela Evolution (`/message/sendText`). A
   resposta é provisória e será trocada pelo agente de cotações. O bot responde a todos
   os números, cadastrados ou não.

## Banco

### Tabela `whatsapp_messages`

| Coluna | Tipo | Origem |
| :--- | :--- | :--- |
| `id` | uuid | gerado |
| `message_id` | text, único | `data.key.id` |
| `remote_jid` | text | `data.key.remoteJid` (`@s.whatsapp.net` ou `@lid`) |
| `phone_jid` | text | `data.key.remoteJidAlt` ou `data.key.senderPn` |
| `push_name` | text | `data.pushName` |
| `type` | text | `data.messageType` |
| `text_content` | text | texto ou legenda |
| `media_mime_type` | text | tipo da mídia |
| `media_path` | text | caminho no bucket `whatsapp-media` |
| `payload` | jsonb | evento completo recebido |
| `supplier_id` | uuid, FK `suppliers.id` | remetente fornecedor |
| `restaurant_id` | uuid, FK `restaurants.id` | remetente restaurante |
| `created_at` | timestamptz | gerado |

A tabela tem RLS ligado e só a `service_role` acessa (select, insert e update). O bucket
`whatsapp-media` é privado. Tabela e bucket são criados por
`20261126000000_whatsapp_messages.sql`; os vínculos, pela migration descrita abaixo.

## Mudança: vínculo com quem enviou

### Regras de negócio (definidas pelo RN em 02/12/2026)

1. A mensagem fica ligada só a quem a enviou: um fornecedor (`suppliers`) ou um
   restaurante (`restaurants`), nunca os dois. O vínculo com a cotação fica para quando
   existir uma tabela de cotações.
2. Se o número não estiver cadastrado ou bater com mais de um cadastro, a mensagem é
   gravada sem vínculo. O bot responde a todos.
3. Se o fornecedor ou o restaurante for apagado, as mensagens dele continuam no banco,
   sem vínculo.

### Migration `20261202000000_whatsapp_messages_remetente.sql`

- Acrescenta `supplier_id` e `restaurant_id`, opcionais, com chave estrangeira
  `on delete set null` (regra 3) e índice.
- A restrição `whatsapp_messages_um_remetente` permite no máximo um dos dois vínculos
  preenchido (regra 1).
- A função `whatsapp_phone_key(phone)` gera a chave de comparação de telefone (abaixo).
- A função `find_whatsapp_sender(phone)` devolve o remetente só quando o telefone bate
  com exatamente um cadastro (regra 2).
- As duas funções só podem ser executadas pela `service_role`.
- O script pode rodar mais de uma vez: usa `add column if not exists`,
  `create index if not exists` e `create or replace function`. É o equivalente em
  Postgres do guard de `ALTER TABLE` do `AGENTS.md`, que foi escrito para SQL Server.

### Comparação de telefones

O cadastro guarda o `telefone` com máscara (`(11) 98765-4321`) ou só com dígitos, e o
WhatsApp manda `55` + DDD + número (`5511987654321@s.whatsapp.net`). A chave de
comparação é **DDD + 8 últimos dígitos**:

| Entrada | Chave |
| :--- | :--- |
| `(11) 98765-4321` | `1187654321` |
| `5511987654321@s.whatsapp.net` | `1187654321` |
| `551187654321@s.whatsapp.net` (número antigo, sem o 9) | `1187654321` |
| `...@lid`, `...@g.us` | nenhuma |

O 9 extra fica fora da chave porque números antigos aparecem no WhatsApp sem ele.

O telefone usado na busca é o primeiro JID `@s.whatsapp.net` entre `remoteJid`,
`remoteJidAlt` e `senderPn`. Um `@lid` não é telefone: se nenhum desses campos trouxer o
número, a mensagem fica sem vínculo. Se a busca falhar, a mensagem também é gravada sem
vínculo e o erro vai para o log, para a mensagem não se perder.

## Mudança: cliente do Supabase compartilhado

Aprovada pelo RT em 03/12/2026, junto com o merge da branch `feat/integracao-banco-dados`
nesta (registrada em `tech-debt.md`, seção "Itens resolvidos nesta fase").

- O `handle-message.ts` passa a usar o `getSupabaseServer()` de `src/lib/supabase/server.ts`,
  o mesmo cliente do onboarding (recurso `backend-supabase.md`). O
  `src/lib/supabase/admin.ts` é removido.
- A URL do projeto passa a vir de `SUPABASE_URL`, no lugar de `NEXT_PUBLIC_SUPABASE_URL`.
- O cliente só é criado na primeira chamada. Com isso, `npm run build` passa sem as
  variáveis do Supabase. Se elas faltarem em execução, a rota do webhook continua
  respondendo e o erro aparece no log ao processar a mensagem; antes, a rota inteira
  falhava ao carregar.
- O resto do comportamento do webhook e do processamento não muda.

## Mudança: extração de ofertas

Decidida por Leonardo (RN de `extracao-ofertas.md`) em 06/12/2026; Miguel revisa no PR.

- Depois de gravar a mensagem e a mídia, o `handle-message.ts` chama `extrairOferta` quando o
  remetente é um fornecedor.
- Se a mensagem virar oferta, a resposta confirma o recebimento e pergunta o que faltou. Nos
  outros casos, continua a resposta provisória.
- Com a oferta completa, chama a negociação, que pode enviar uma contraproposta 15 segundos
  depois (`negociacao.md`).
- Um erro na extração vai para o log e não impede a resposta.
- Se o download ou o upload da mídia falhar, o bot pede para enviar de novo (TD-22).
- As chamadas à Evolution passam a ter timeout de 30 segundos.

## Mudança: números permitidos em teste

Pedida por Leonardo em 06/12/2026, para testar com um número pessoal no lugar do bot; Miguel
revisa no PR.

- `WHATSAPP_NUMEROS_PERMITIDOS` recebe telefones com DDD, separados por vírgula. Vazia, nada
  muda: o bot atende todos.
- Preenchida, a mensagem de qualquer outro número é ignorada antes de chegar ao banco, à IA ou
  à resposta, e o envio para outro número falha sem chamar a Evolution.
- Na dúvida, bloqueia: se a variável só tiver valores inválidos, ninguém é atendido, e uma
  mensagem `@lid` sem telefone é ignorada.
- A comparação usa DDD + 8 últimos dígitos, como em "Comparação de telefones", mas no código,
  para decidir antes de acessar o banco.
- A resposta a um `@lid` é liberada porque só existe para mensagem que já passou pela trava.

Arquivo: `src/features/whatsapp/lib/numerosPermitidos.ts`.

A trava vale para a aplicação. A Evolution continua recebendo todas as conversas do número
conectado e, por padrão, guarda tudo no Postgres do Docker. Com um número pessoal, desligue
isso no `.env` antes de ler o QR Code e recrie o container com `docker compose up -d`:

```
DATABASE_SAVE_DATA_NEW_MESSAGE=false
DATABASE_SAVE_MESSAGE_UPDATE=false
DATABASE_SAVE_DATA_CONTACTS=false
DATABASE_SAVE_DATA_CHATS=false
DATABASE_SAVE_DATA_LABELS=false
DATABASE_SAVE_DATA_HISTORIC=false
DATABASE_SAVE_IS_ON_WHATSAPP=false
LOG_LEVEL=ERROR,WARN
```

Sem as mensagens salvas, a Evolution não entrega imagem, áudio nem PDF: o teste é só com texto.

## Mudança: conversa natural

Decidida por Leonardo em 06/12/2026; Miguel revisa no PR. Regras em `conversa.md`.

- Mensagens de fornecedores não são mais respondidas uma a uma: entram num lote, e o
  `handle-message.ts` chama `conversar`. Isso substitui as respostas da seção anterior.
- `sendText` aceita o tempo de "digitando...".

## Mudança: só fornecedores cadastrados

Decidida por Leonardo em 08/12/2026, porque o número conectado pode ser pessoal; Miguel revisa no PR. Substitui as
regras acima sobre quem não é fornecedor.

- Mensagem de quem não é fornecedor cadastrado não é gravada, lida pela IA nem respondida.
- O mesmo vale para telefone que está em mais de um cadastro: não dá para saber quem escreveu.
- Se a busca do remetente falhar, o erro vai para o log e a mensagem não é gravada.
- Um fornecedor cadastrado é atendido sempre, mesmo sem cotação aberta.

## Dependências e cuidados

- `suppliers` e `restaurants` são criadas por `supabase/migrations/0001_init.sql`, da
  branch `feat/integracao-banco-dados` (recurso `backend-supabase.md`), integrada a esta
  em 03/12/2026. Num banco novo, o `0001_init.sql` roda antes das migrations desta
  integração, e a `20261202000000_whatsapp_messages_remetente.sql` depende dele.
- O `0001_init.sql` começa com `drop table if exists ... cascade`. Se rodar de novo, apaga
  os dados de fornecedores e restaurantes e remove as chaves estrangeiras de
  `whatsapp_messages`.
- Migrations aplicadas pelo SQL Editor não entram no histórico de migrations do projeto, e
  um `supabase db push --remote` tentaria rodá-las de novo: o `0001_init.sql` apagaria os
  cadastros (item anterior) e o `20261126000000_whatsapp_messages.sql` falharia porque a
  tabela já existe. Antes do primeiro `db push --remote` num projeto em que elas foram
  aplicadas assim, marque as três como aplicadas:
  `supabase migration repair --status applied --remote 0001 20261126000000 20261202000000`.

## Variáveis de ambiente

Centralizadas em `.env` (modelo em `.env.example`), lidas pela aplicação e pelo Docker:

| Variável | Uso |
| :--- | :--- |
| `EVOLUTION_API_URL` | URL da Evolution, sem barra no final |
| `EVOLUTION_API_KEY` | apikey da instância |
| `EVOLUTION_INSTANCE` | nome da instância |
| `EVOLUTION_WEBHOOK_SECRET` | valor esperado no header `x-webhook-secret` |
| `WHATSAPP_NUMEROS_PERMITIDOS` | opcional, só para testes: únicos números atendidos |
| `AUTHENTICATION_API_KEY` | chave global do container Evolution (docker-compose) |
| `SUPABASE_URL` | URL do projeto Supabase, sem `/rest/v1` |
| `SUPABASE_SERVICE_ROLE_KEY` | chave `service_role` ou secret key `sb_secret_...` |

As duas variáveis do Supabase são as mesmas do onboarding, lidas pelo `getSupabaseServer()`.

## Ambiente local

- `docker compose up -d` sobe Evolution, Postgres e Redis. As variáveis (incluindo a
  chave global `AUTHENTICATION_API_KEY`) ficam em `.env` (modelo em `.env.example`).
- Na instância usada no desenvolvimento, o webhook aponta para
  `http://host.docker.internal:3001/api/webhooks/evolution`; com essa configuração, o
  Next.js roda com `npm run dev -- -p 3001`.
- A pasta `supabase/` versiona só as migrations (decisão do RT em 03/12/2026). A
  configuração e o estado do CLI do Supabase (`supabase/config.jsonc`, `supabase/.gitignore`
  e `supabase/.temp`) ficam fora do repositório e estão no `.gitignore` da raiz. Se precisar
  deles, gere na sua máquina com `npx supabase init` e `npx supabase link`.

## Fora de escopo nesta fase

- Vínculo da mensagem com cotações.
- Índice por telefone em `suppliers` e `restaurants`: a busca percorre as duas tabelas,
  o que basta para o volume do MVP.
- Respostas diferentes para números cadastrados e não cadastrados.
