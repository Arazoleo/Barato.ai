# Validador — Pedido inteligente

Recurso correspondente: `docs/resources/pedido-inteligente.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Typecheck, lint, testes e build passam | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Contas certas | Cada linha da tabela "Regras de leitura" tem teste em `montarPedido.test.ts` |
| 3 | Nada inventado | Sem quantidade, tamanho, preço ou data na lista, o campo volta nulo |
| 4 | Lista misturada | Fica a categoria com mais itens; os outros aparecem no aviso |
| 5 | Entrada recusada | Sem conteúdo, texto com mais de 4.000 caracteres, arquivo de tipo ou tamanho não aceito: `400`, sem chamar a IA |
| 6 | Falha da IA | Responde `502` com mensagem para o dono; lista sem itens: `422` |
| 7 | Leitura com o Gemini real | `AVALIAR_GEMINI=1 node --env-file=.env node_modules/.bin/vitest run src/features/pedidos/avaliacao`: todos os casos passam (gasta cota, fora do CI) |

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Escrever "50kg de tomate até 5 o quilo, pra sexta, pix" | Formulário preenchido; nada é enviado antes do botão |
| 2 | Gravar um áudio com dois itens | Os dois itens aparecem |
| 3 | Mandar foto de lista escrita à mão e um PDF | Itens preenchidos; o que faltou fica em branco e com aviso |
| 4 | Negar o microfone | Mensagem clara; texto e arquivo continuam funcionando |
| 5 | Celular (375 px) e teclado | Sem rolagem horizontal; todos os controles têm rótulo e foco visível |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 2 a 4 e 7 | Regras de leitura |
| Automáticos 5 e 6 | API |
| Funcionais 1 a 5 | Tela |
