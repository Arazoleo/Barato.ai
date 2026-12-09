# Validador: conta e login

Recurso correspondente: `docs/resources/conta.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Cadastro com conta | `api/onboarding/route.test.ts`: cria a conta e o cadastro; se a gravação falhar, apaga a conta |
| 3 | Cadastro antigo | Mesmo CNPJ e e-mail atualiza; outro e-mail ou CNPJ com conta: `409` |
| 4 | Pedido de outro restaurante | `acaoDoPedido.test.ts`: `404`; sem login ou com conta de fornecedor: `401` |
| 5 | Volta depois do login | `destino.test.ts`: só aceita caminho do próprio site |
| 6 | Senha segura | `senha.test.ts`: cada regra que falta recusa a senha |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Concluir o cadastro | Já logado, com "Ir para o painel" |
| 2 | Abrir um pedido sem login | Vai para "Entrar" e, depois do login, volta ao pedido |
| 3 | Abrir o link de um pedido de outro restaurante | Página 404 |
| 4 | Sair | O painel volta a pedir login |
| 5 | Senha fraca ou repetida diferente | A tela diz o problema e não envia |
| 6 | Recarregar no meio do cadastro | As respostas voltam, e a senha não |
| 7 | CNPJ já cadastrado (tipo escolhido), ao enviar no chat | Mostra "Este CNPJ já está cadastrado." e pede outro; não avança |
| 8 | E-mail já em uso, ao enviar no chat | Mostra que o e-mail já existe e pede outro; não avança |
