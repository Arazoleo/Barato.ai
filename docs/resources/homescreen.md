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

Desde 09/12/2026 (pedido por Leonardo, com o conceito da isla.to como referência, não o estilo nem as cores; branch
`feat/landing-narrativa`), a tela conta a história em rolagem, em `src/features/onboarding/components/landing/`:

1. **Abertura**: promessa, "Fazer cadastro" e "Já tenho conta", e o **quadro ao vivo** (`PipelineAoVivo.tsx`): um
   pedido fictício de 50 kg de tomate passa por "Cotação enviada", "Oferta recebida", "Negociando" e "Condição
   final"; no fim, o melhor custo real se destaca com a economia e o botão "Aprovar". Fornecedores e valores
   fictícios (`pipeline.ts`).
2. **Comprar sozinho × com o Barato.ai** (`Comparacao.tsx`): as dores são riscadas uma a uma e os ganhos aparecem.
3. **O que você ganha**: três cards.
4. **Como funciona**: os quatro passos e uma conversa fictícia do agente no WhatsApp (`ConversaDemo.tsx`), com o
   pedido para cobrir a melhor oferta (`negociacao.md`).
5. **Para fornecedores**: o Radar de demanda (`radar-demanda.md`), com o globo 3D.
6. **Fechamento**: chamada para o cadastro.

As seções entram ao chegar na tela (`Revelar.tsx`). Com "reduzir movimento", tudo aparece parado e o quadro mostra o
resultado final. As animações só rodam com a seção na tela.

Desde 09/12/2026 (pedido por Leonardo; Ana revisa no PR), a tela é um painel escuro com um **globo 3D** à direita
(`GloboDeCotacoes.tsx` e `globo.ts`, com three.js): pontos formam a esfera, e arcos laranja saem de São Paulo, como
cotações enviadas; parte volta em azul, como ofertas recebidas. Uma legenda explica as cores.

- O three.js só é baixado nesta tela, depois que a página abre.
- Com "reduzir movimento", o globo fica parado, com alguns arcos já desenhados. Sem WebGL, fica só o fundo.
- O globo é decorativo (`aria-hidden`). No celular, fica acima do texto.
- Os três benefícios deram lugar aos quatro passos: você pede, o agente cota, ele negocia e você aprova.

- Selo "Assistente de compras com IA".
- Título e subtítulo apresentando o Grupo Barato.ai.
- Botão principal **"Fazer cadastro"**, que chama `onStart()` e abre o chat de credenciamento.
- Botão secundário **"Já tenho conta"**, que leva a `/login`. Quem já está logado vai direto para
  `/dashboard` (`conta.md`).
- Quatro passos (ícone + título + legenda).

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
