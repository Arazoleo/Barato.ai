# Validador — Integração com WhatsApp (Evolution API)

Recurso correspondente: `docs/resources/whatsapp-integracao.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Projeto compila | `npm run typecheck` sai com código 0 |
| 2 | Build passa | `npm run build` sai com código 0, com o `.env` preenchido e também sem as variáveis do Supabase definidas |
| 3 | Sem imports/variáveis não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 4 | Chave do servidor não vaza para o cliente | `SUPABASE_SERVICE_ROLE_KEY` só aparece em `src/lib/supabase/server.ts`; `server.ts`, `evolution.ts` e `handle-message.ts` importam `server-only` |
| 5 | Webhook recusa chamadas sem o secret | `POST /api/webhooks/evolution` sem `x-webhook-secret`, ou com valor errado, responde `401` |
| 6 | Webhook ignora o que não é mensagem recebida | Evento diferente de `messages.upsert`, `fromMe` e grupo respondem `200` e não gravam linha |
| 7 | Mensagem gravada uma vez | Evento `MESSAGES_UPSERT` de texto grava 1 linha; reenviar o mesmo evento mantém 1 linha |
| 8 | Só fornecedores | `handle-message.test.ts`: restaurante, número sem cadastro ou em mais de um não gera linha, leitura nem resposta |
| 9 | Migration pode rodar de novo | Aplicar `20261202000000_whatsapp_messages_remetente.sql` duas vezes não gera erro |
| 10 | Chave de telefone | `whatsapp_phone_key` devolve `1187654321` para `(11) 98765-4321`, `11987654321`, `5511987654321@s.whatsapp.net`, `551187654321@s.whatsapp.net` e `5511987654321:12@s.whatsapp.net`, e nulo para `@lid`, `@g.us` e valor nulo |
| 11 | Remetente único | `find_whatsapp_sender` devolve 1 linha com o fornecedor ou o restaurante cujo telefone bate, e nenhuma linha para número desconhecido, `@lid` ou telefone presente em dois cadastros |
| 12 | Um remetente por mensagem | Gravar `supplier_id` e `restaurant_id` na mesma linha viola `whatsapp_messages_um_remetente` |
| 13 | Apagar cadastro mantém as mensagens | Apagar um fornecedor deixa as mensagens dele no banco, com `supplier_id` nulo |
| 14 | Funções restritas | `has_function_privilege` é verdadeiro para `service_role` e falso para `anon` e `authenticated` em `find_whatsapp_sender(text)` e `whatsapp_phone_key(text)` |
| 15 | Configuração do CLI do Supabase fora do repositório | `git ls-files supabase` lista só arquivos de `supabase/migrations/`, e `git check-ignore supabase/config.jsonc supabase/.gitignore supabase/.temp` devolve os três caminhos |
| 16 | Trava de números | Com `WHATSAPP_NUMEROS_PERMITIDOS` preenchida, mensagem de outro número não acessa o banco nem gera resposta, e `sendText` para outro número falha sem chamar a Evolution; valor inválido bloqueia todos; vazia, libera todos |

Os critérios 5 a 8 rodam contra o `next dev` com payloads simulados da Evolution e um
número inexistente (`000000000000@s.whatsapp.net`), para o bot não responder a ninguém.

Os critérios 9 a 14 rodam num Postgres descartável (Docker) com `0001_init.sql` e as duas
migrations da integração aplicadas, para não mexer nos dados do projeto. O banco recebe
antes os papéis `anon`, `authenticated` e `service_role` e os default privileges do schema
`public` iguais aos do Supabase, que dão `EXECUTE` em funções novas para `anon` e
`authenticated`; sem isso, o critério 14 não testa a situação real.

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Fornecedor cadastrado manda mensagem pelo WhatsApp | Linha em `whatsapp_messages` com o `supplier_id` dele e `restaurant_id` nulo; o bot responde |
| 2 | Restaurante cadastrado manda mensagem | Linha com o `restaurant_id` dele e `supplier_id` nulo; o bot responde |
| 3 | Número não cadastrado manda mensagem | Nada é gravado e o bot não responde |
| 4 | Imagem, áudio e PDF | Arquivo no bucket `whatsapp-media` e `media_path` preenchido |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 1 a 4 | Arquitetura, Variáveis de ambiente e Mudança: cliente do Supabase compartilhado |
| Automáticos 5 a 7 | Webhook `POST /api/webhooks/evolution` e Processamento |
| Automáticos 8 a 14, funcionais 1 a 3 | Mudança: vínculo com quem enviou (regras 1 a 3) |
| Funcional 4 | Processamento, passo 4 |
| Automático 15 | Ambiente local |
| Automático 16 | Mudança: números permitidos em teste |
