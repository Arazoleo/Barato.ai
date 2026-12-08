# Validador — Busca de novos fornecedores

Recurso correspondente: `docs/resources/busca-fornecedores.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Filtros | Inativa, sem telefone, MEI e empresário individual não aparecem |
| 3 | Já cadastrados | CNPJ em `suppliers`, com ou sem máscara, não aparece |
| 4 | Telefone | Celular de 8 dígitos ganha o 9; fixo não tem WhatsApp |
| 5 | Cidade | "SAO PAULO" e "São Paulo" acham o mesmo município; cidade desconhecida gera erro |
| 6 | Dados mínimos | A resposta só tem CNPJ, nome, bairro, telefone e WhatsApp |
| 7 | Nenhum envio | A rota não usa o cliente da Evolution |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Buscar em um pedido aberto | Lista de empresas da cidade e da categoria |
| 2 | Clicar em "Convidar no WhatsApp" | Abre o WhatsApp do dono com o texto pronto, sem enviar |
| 3 | Pedido encerrado | A busca não aparece |
| 4 | Fonte fora do ar | Mensagem de erro; o resto da página funciona |
| 5 | Celular (375 px) | Sem rolagem horizontal |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 e 6 | Privacidade |
| Automáticos 3 a 5 | Fluxo e Regras |
| Automático 7 | Decisões do RN |
| Funcionais 1 a 5 | Fluxo, Regras e API |
