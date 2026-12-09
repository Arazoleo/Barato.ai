# Validador: modo claro e escuro

Recurso correspondente: `docs/resources/tema.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Passos do CI | Typecheck, lint, `npm run test:coverage` e `npm run build` saem com código 0 |
| 2 | Script inicial | `src/lib/tema.test.ts`: escolha salva vale mais que o aparelho; valor inválido ou `localStorage` bloqueado segue o aparelho |
| 3 | Sem cor fixa nas telas | `grep -rnE "bg-white[^/]\|text-navy-900\|text-brand-[67]00" src --include='*.tsx'` não retorna nada |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | Primeira visita com o aparelho no escuro | Abre no escuro, sem piscar em branco |
| 2 | Clicar no botão e recarregar | O tema escolhido continua, também nas outras páginas |
| 3 | Início, cadastro, novo pedido e página do pedido no escuro | Tudo legível, inclusive campos, data, avisos de erro e modal |
| 4 | As mesmas telas no claro | Iguais às de antes, com o botão a mais no cabeçalho |
| 5 | Botão pelo teclado | Recebe foco visível e troca com Enter ou Espaço |
| 6 | "Reduzir movimento" ligado | A troca é imediata |
