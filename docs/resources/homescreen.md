# Tela inicial (Home / Welcome)

| Campo | Valor |
| :--- | :--- |
| RN | Ana Beatriz Ribeiro Garcia |
| RT | Ana Beatriz Ribeiro Garcia |
| Repositórios afetados | `Barato.ai` (front) |
| sql_path | — (sem banco) |
| Status | implementado |

## Objetivo

Primeira tela do aplicativo, exibida antes do credenciamento. Apresenta o produto e
inicia a conversa de cadastro.

## Componentes

- `src/features/onboarding/components/OnboardingExperience.tsx` — alterna entre a tela
  inicial e o chat. Mantém o estado local `started`:
  - `started = false` → renderiza `WelcomeScreen`.
  - `started = true` → renderiza `OnboardingChat`.
- `src/features/onboarding/components/WelcomeScreen.tsx` — a landing em si.

## Conteúdo da WelcomeScreen

- Selo "Assistente de compras com IA".
- Título e subtítulo apresentando o Grupo Barato.ai.
- Botão principal **"Fazer cadastro"**, que chama `onStart()` e abre o chat de credenciamento.
- Botão secundário **"Já tenho conta"**, que leva a `/login`. Quem já está logado vai direto para
  `/dashboard` (`conta.md`).
- Três benefícios (ícone + título + legenda): Economia real, Mais tempo, Compras seguras.

## Navegação

- **Entrar no cadastro:** botão "Fazer cadastro" → `onStart()` → `OnboardingExperience`
  passa a renderizar `OnboardingChat`.
- **Depois do cadastro** (pedido por Leonardo em 08/12/2026, branch `feat/conta-painel-mapa`;
  Ana revisa no PR): a mensagem final diz o próximo passo.
  - Quem conclui já está logado (`conta.md`) e tem o botão **"Ir para o painel"**.
  - Restaurante: "Agora você já pode pedir sua primeira cotação", com o botão **"Pedir cotação"**.
  - Fornecedor que escolheu WhatsApp: avisa que os pedidos de cotação chegam por lá.
  - Fornecedor só com e-mail: avisa que, por enquanto, as cotações saem só pelo WhatsApp.
- **Voltar à tela inicial:** a logo do cabeçalho leva à tela inicial e, para quem está logado, ao painel.
- **Pular para o conteúdo:** o `AppShell` (moldura de todas as páginas) começa com o link
  "Pular para o conteúdo", invisível até receber o foco pelo Tab, que leva ao `<main
  id="conteudo">`. Atende ao eMAG e à WCAG 2.4.1; apontado pelo avaliador AMAWeb em 06/12/2026.
- **Contraste:** o destaque em laranja dos títulos ("negócio" na tela inicial e "Grupo
  Barato.ai" no chat) usa `accent-600` (3,36:1 sobre branco), que atende ao mínimo da WCAG AA
  para texto grande (3:1). O `accent-500` dava 2,80:1. O logo (laranja sobre azul-marinho,
  6,03:1) e os ícones decorativos continuam com `accent-500`.
- **Cancelar o cadastro:** o botão "Cancelar cadastro" (no topo do chat) abre um modal de
  confirmação no visual do site (`<dialog>` nativo, no lugar do `window.confirm` do navegador),
  com "Continuar cadastro" (foco inicial; também por Esc ou clique fora) e "Sim, cancelar".
  Confirmado, apaga o rascunho (`restart()`) e também chama `onFinish()`, voltando à tela inicial.
  Antes, zerava o fluxo e permanecia no chat, o que contrariava o que "cancelar" sugere
  (mudança pedida por Pedro em 06/12/2026, branch `feat/navegacao-voltar`).

## Fora de escopo

- Autenticação / login.
- Conteúdo dinâmico (os benefícios são fixos no componente).
