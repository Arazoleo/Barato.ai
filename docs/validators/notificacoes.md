# Validador: notificações

Recurso correspondente: `docs/resources/notificacoes.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Avisos de cada conta | `montar.test.ts` cobre todos os tipos (incluindo `melhor_oferta`), a ordem e a contagem de novas |
| 3 | E-mail de melhor oferta | `emailMelhorOferta.test.ts` valida assunto, cálculo de economia, escape de HTML e link do pedido; `email.test.ts` valida envio via Resend e fallback quando não configurado |
| 4 | Preferência de e-mail | `api/notifications/preferences/route.test.ts` valida `401`, `400` e `200` |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Fornecedor responde com o site aberto em qualquer página | Em até 5 segundos após a leitura, aparece o aviso e o sino mostra 1 |
| 2 | Oferta assume o 1º lugar no ranking | Destaque "Nova melhor oferta!" em `/notifications` e disparo de e-mail ao restaurante (quando `notificar_email = true` e Resend configurado) |
| 3 | Abrir `/notifications` | Lista com a mais nova no topo, separação de novas vs. anteriores, filtros funcionando e o número do sino some |
| 4 | Alternar preferência de e-mail em `/notifications` | Salva no banco e persiste ao recarregar |
| 5 | Celular e modo escuro | Filtros, switch e lista de notificações legíveis e sem quebra |
