# Conta e login

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo (pedido em 08/12/2026); Ana, dona do cadastro e do back-end, revisa no PR |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API + banco) |
| Branch | `feat/conta-painel-mapa` |
| sql_path | `supabase/migrations/20261209000000_conta.sql` |
| Status | aprovado |

## Regras

1. A conta é criada no fim do cadastro, com o e-mail comercial e uma senha segura: 8 a 72
   caracteres, com maiúscula, minúscula, número e símbolo, digitada duas vezes. O servidor confere de novo.
   Quem conclui o cadastro já sai logado.
2. Uma conta tem um cadastro: restaurante ou fornecedor. Para ter os dois, use dois e-mails.
3. O restaurante só vê e altera os próprios pedidos. O link do pedido sem login não abre mais.
4. Criar pedido, ler a lista com a IA e buscar fornecedores exigem conta de restaurante.
   Isso resolve TD-23 e TD-26.
5. **A aba de cadastro só cria cadastros novos.** CNPJ e e-mail já existentes são recusados logo
   no chat: ao enviar o CNPJ, depois da consulta ATIVA, o sistema checa a tabela do tipo escolhido
   e bloqueia se já houver cadastro; ao enviar o e-mail, checa `restaurants`, `suppliers` e o
   Supabase Auth e bloqueia se já estiver em uso. Com isso, na prática não se chega ao fim do
   cadastro pela aba com CNPJ ou e-mail repetido.
   O `POST /api/onboarding` mantém a validação de unicidade como rede de segurança (ver
   `backend-supabase.md`): o caminho de completar um cadastro antigo sem conta (mesmo CNPJ + mesmo
   e-mail) segue existindo só nesse endpoint, para o caso de uma gravação simultânea.

## Como funciona

- Supabase Auth, usado só pelo servidor com a `service_role`. O navegador não recebe chave, e os
  cookies da sessão são `httpOnly`. Não há variável de ambiente nova.
- `restaurants.user_id` e `suppliers.user_id` ligam o cadastro à conta.
- `src/middleware.ts` renova a sessão ao abrir uma página.
- A senha não entra no rascunho do cadastro (`localStorage`) nem nas respostas do chat.
- A migration também liga o RLS em `restaurants` e `suppliers`. Só o servidor acessa essas tabelas,
  e a `service_role` ignora o RLS.

| Rota | Resposta |
| :--- | :--- |
| `POST /api/onboarding` | Como antes, mais `senha`. `409` se o CNPJ ou o e-mail já tem conta |
| `POST /api/account/login` | `200`; `400` dados inválidos; `401` e-mail ou senha errados |
| `POST /api/account/logout` | `200` |

Nas rotas do pedido, `401` sem login de restaurante e `404` se o pedido é de outro.

## Limites conhecidos

- **O e-mail não é confirmado e não há recuperação de senha.** Os dois dependem de um serviço de
  envio de e-mail, que o projeto ainda não tem. Necessário antes do uso real (TD-28).
- O Supabase limita tentativas de login por IP, e todas saem do servidor do site. Muitas
  tentativas erradas podem travar o login de todos por alguns minutos (TD-28).
