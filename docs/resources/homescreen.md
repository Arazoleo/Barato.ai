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
- Botão secundário **"Pedir cotação"**, que leva a `/pedidos/novo` (recurso `pedidos.md`),
  para restaurantes já cadastrados.
- Três benefícios (ícone + título + legenda): Economia real, Mais tempo, Compras seguras.

## Navegação

- **Entrar no cadastro:** botão "Fazer cadastro" → `onStart()` → `OnboardingExperience`
  passa a renderizar `OnboardingChat`.
- **Voltar à tela inicial:** ao concluir o credenciamento, o botão "Voltar ao início"
  do `OnboardingChat` chama `onFinish()`, que volta `started` para `false`. O botão
  "Cancelar cadastro" (no topo do chat) também zera o fluxo, mas permanece no chat.

## Fora de escopo

- Autenticação / login.
- Conteúdo dinâmico (os benefícios são fixos no componente).
