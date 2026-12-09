# Validador — Tela inicial e navegação do credenciamento

Recurso correspondente: `docs/resources/homescreen.md`.

Validador criado junto com a mudança do botão "Cancelar cadastro" (branch
`feat/navegacao-voltar`); cobre só a navegação. Os demais itens da tela inicial podem ser
acrescentados pela RN do recurso.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Projeto compila e segue o lint | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` e `npm run lint` saem com código 0 |
| 2 | Cancelar chama `onFinish()` | Em `OnboardingChat.tsx`, o botão "Sim, cancelar" do modal chama `flow.restart()` e `onFinish()` |
| 3 | Sem pop-up do navegador | `grep -rn "window.confirm" src/features/onboarding` não retorna nada |
| 4 | Link para saltar blocos | `src/components/layout/AppShell.tsx` tem `<a href="#conteudo">` como primeiro elemento e o `<main id="conteudo">` |
| 5 | Contraste do destaque nos títulos | `grep -rn "text-accent-500" src/features/onboarding/components/WelcomeScreen.tsx src/features/onboarding/components/OnboardingChat.tsx` lista só o ícone dos benefícios (não os `<h1>`) |
| 6 | Mensagem final por perfil | `src/features/onboarding/lib/flow.test.ts` cobre restaurante, fornecedor com WhatsApp e fornecedor só com e-mail |

## Critérios funcionais (verificação manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | "Fazer cadastro" | Abre o chat de credenciamento |
| 2 | Responder algumas perguntas, "Cancelar cadastro" | Abre o modal no visual do site (não o pop-up do navegador), com o fundo escurecido e o foco em "Continuar cadastro" |
| 3 | No modal, "Sim, cancelar" | Volta à tela inicial; "Fazer cadastro" de novo começa da primeira pergunta, sem respostas antigas |
| 4 | No modal, "Continuar cadastro", Esc ou clique fora do card | Fecha o modal e continua no chat, com as respostas preservadas |
| 5 | Concluir o credenciamento e "Ir para o painel" | Abre `/dashboard`, já logado |
| 6 | Abrir qualquer página e apertar Tab | Aparece "Pular para o conteúdo" no canto superior esquerdo; Enter leva o foco ao conteúdo |
| 7 | Avaliar o HTML da tela inicial e da tela de cadastro no AMAWeb | Nota 10, sem erros |
| 8 | Concluir como restaurante e clicar em "Pedir cotação" | Abre o novo pedido, já logado |
| 9 | Concluir como fornecedor | Sem "Pedir cotação"; o texto fala do WhatsApp |
