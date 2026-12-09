# Validador — Busca de novos fornecedores

Recurso correspondente: `docs/resources/busca-fornecedores.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Filtros | Inativa, sem telefone, MEI e empresário individual não aparecem |
| 3 | Já cadastrados | CNPJ em `suppliers`, com ou sem máscara, não aparece |
| 4 | Telefone | Celular de 8 dígitos ganha o 9; fixo não tem WhatsApp; 99999-9999 não aparece |
| 5 | Cidade | "SAO PAULO" e "São Paulo" acham o mesmo município; cidade desconhecida gera erro |
| 6 | Dados mínimos | A resposta só tem CNPJ, nome, bairro, rua, CEP, telefone e WhatsApp |
| 7 | Nenhum envio | A rota não usa o cliente da Evolution |
| 8 | Localização | `localizacao.test.ts`: endereço, reserva pelo CEP, sem pino quando não encontra ou está longe |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Procurar em `/suppliers` | O globo voa até a cidade, os pinos caem e a lista aparece |
| 2 | "Perto de mim", com e sem permissão | Com: cidade onde a pessoa está, mais próximos primeiro e com os km. Sem: cidade do cadastro, com aviso |
| 3 | Clicar em "Convidar" | Abre o WhatsApp do dono com o texto pronto, sem enviar |
| 4 | Clicar em um pino ou em "Ver no mapa" | O pino e o card ficam destacados |
| 5 | Fonte fora do ar | Mensagem de erro; o resto da página funciona |
| 6 | Celular (375 px) | Sem rolagem horizontal |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 e 6 | Privacidade |
| Automáticos 3 a 5 | Fluxo e Regras |
| Automático 7 | Decisões do RN |
| Funcionais 1 a 6 | Fluxo, Regras e API |
