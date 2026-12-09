[![Typing SVG](https://readme-typing-svg.demolab.com?font=Fira+Code&pause=1000&center=true&width=435&lines=Bem-vind%40+ao+Barato.ai+)](https://git.io/typing-svg)

Comparar fornecedores é um labirinto: com frete, pedido mínimo e condições de pagamento, o menor preço vira apenas a ponta do iceberg. Com o Barato.ai, você não precisa quebrar a cabeça — o agente avalia cada entrelinha, faz a matemática e revela qual proposta realmente protege o caixa do seu restaurante, garantindo que o barato seja barato de verdade.

O **Barato.ai** é um sistema baseado em agentes de inteligência artificial projetado para automatizar o processo de compras de restaurantes, cobrindo de ponta a ponta: desde a busca de fornecedores até a aprovação do pedido, achamos para você a melhor oferta.

## Como Funciona

O agente de IA assume o trabalho repetitivo e operacional da cotação, enquanto o dono do restaurante mantém o controle e a decisão final.

1. **Onboarding:** o dono define os produtos, as quantidades desejadas e os limites de negociação.
2. **Busca e Contato:** o serviço busca fornecedores na região e dispara pedidos de cotação via **integração com e-mail e WhatsApp**.
3. **Extração de Dados:** um pipeline inteligente lê e transforma respostas não estruturadas dos fornecedores (texto, áudio, foto e PDF) em ofertas padronizadas.
4. **Motor de Decisão (Negociação):** o agente calcula o custo real de cada proposta (considerando fretes, prazos e taxas) e conduz rodadas de negociação automáticas com os fornecedores, respeitando as regras estabelecidas.
5. **Aprovação Humana:** o agente monta um ranking com as melhores recomendações. Se o dono aprovar, o pedido é fechado. Se recusar, o pedido pode ser ajustado e o agente retoma a negociação.

## Público Inicial

O MVP (Produto Mínimo Viável) é focado em **restaurantes de uma única região**. Esse público foi escolhido pela alta frequência de compras (semanais), gerando um volume rico de cotações para testes de software. No futuro, a mesma arquitetura poderá ser adaptada para outros segmentos ajustando apenas o onboarding.

## Escopo do Projeto (MVP)

| No MVP | Futuras Atualizações |
| :--- | :--- |
| Onboarding com produtos, quantidades e limites | Outros segmentos além de restaurantes |
| Busca de fornecedores em uma região específica | Cobertura de várias regiões |
| **Integração com WhatsApp** e e-mail para cotação | Disparos em massa para fornecedores desconhecidos |
| Leitura de respostas em texto, áudio, foto e PDF | Integração com sistemas de gestão (ERP) do restaurante |
| Negociação automática dentro dos limites definidos | Fechamento automático de compras sem aprovação |
| Ranking pelo custo real e painel de aprovação | Pagamento processado dentro da plataforma |

## Front-end — Credenciamento

Onboarding conversacional determinístico de restaurantes e fornecedores. O rascunho é mantido no `localStorage` durante o preenchimento; ao concluir, os dados são gravados no Supabase via API (ver `docs/resources/backend-supabase.md`). Variáveis de ambiente centralizadas em `.env` (modelo em `.env.example`).

```bash
npm install
npm run dev        # http://localhost:3000
npm run build
npm run typecheck
```

### Estrutura

```
src/
  app/
    layout.tsx, page.tsx, globals.css   layout, página e tema
    api/cnpj/[cnpj]/route.ts            GET: consulta/valida CNPJ na BrasilAPI
    api/onboarding/route.ts            POST: valida (Zod), revalida CNPJ e grava
  features/onboarding/
    config/onboardingFlow.ts           etapas e perguntas (fonte única do fluxo)
    types.ts                           tipos de perguntas, respostas e etapas
    hooks/useOnboardingFlow.ts         estado do fluxo (reducer + persistência)
    components/                        experiência, chat, card de CNPJ, revisão, progresso
    lib/
      flow.ts                          regras do fluxo (perguntas visíveis, próxima)
      fieldFormats.ts                  máscaras e validações de campo
      validators.ts                    validações puras (e-mail, telefone, UF, número)
      onboardingSchema.ts              schema Zod de validação (servidor)
      mapToDb.ts                       converte respostas em linhas das tabelas
      cnpj/service.ts                  consulta de CNPJ na BrasilAPI (servidor)
      fetchCnpj.ts / submitOnboarding.ts  clientes do front para a API
  lib/
    supabase/server.ts                 cliente Supabase (service role, server-only)
    cn.ts                              utilitário de classes CSS
  components/
    layout/AppShell, ui/Button, ui/Logo   componentes transversais
```

### Banco de dados

O schema fica em `supabase/migrations/0001_init.sql` (tabelas `suppliers` e `restaurants`).
Detalhes de arquitetura, validação e mapeamento em `docs/resources/backend-supabase.md`.

## Canais de mensagem — WhatsApp

Recebe as mensagens enviadas ao número do Barato.ai pela Evolution API, grava cada uma no Supabase ligada ao fornecedor ou restaurante que a enviou e responde (ver `docs/resources/whatsapp-integracao.md`). Além das variáveis do Supabase, configure `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE` e `EVOLUTION_WEBHOOK_SECRET` em `.env` (modelo em `.env.example`).

```bash
docker compose up -d       # Evolution API, Postgres e Redis; variáveis em .env (modelo em .env.example)
npm run dev -- -p 3001     # porta usada pelo webhook da instância de desenvolvimento
```

### Estrutura

```
src/
  app/api/webhooks/evolution/route.ts   POST: recebe os eventos da Evolution (exige x-webhook-secret)
  features/whatsapp/lib/
    handle-message.ts                   grava a mensagem e a mídia, liga ao remetente e responde
    evolution.ts                        cliente da Evolution API (envio de texto, download de mídia)
```

### Banco de dados

`supabase/migrations/20261126000000_whatsapp_messages.sql` cria a tabela `whatsapp_messages` e o bucket `whatsapp-media`; `supabase/migrations/20261202000000_whatsapp_messages_remetente.sql` liga cada mensagem a `suppliers` ou `restaurants`. As duas rodam depois do `0001_init.sql`.

## Cotações

O restaurante cria o pedido em `/orders/new`, os fornecedores compatíveis recebem a cotação pelo WhatsApp, o Gemini lê as respostas, o agente conversa e negocia dentro dos limites do dono e a página do pedido mostra o ranking pelo custo real, para ele aprovar a compra (ver `docs/resources/pedidos.md`, `cotacoes.md`, `extracao-ofertas.md`, `negociacao.md` e `conversa.md`). Configure também `GOOGLE_GENERATIVE_AI_API_KEY` em `.env`. Com o free tier do Gemini, use só dados fictícios. O restaurante e o fornecedor entram com a conta criada no cadastro e acompanham tudo em `/dashboard` (ver `conta.md`, `painel.md`, `notificacoes.md` e `busca-fornecedores.md`).

```
src/
  app/(private)/, app/api/         telas de quem está logado e rotas
  features/account/                conta, login e dono do pedido
  features/dashboard/              painel do restaurante e do fornecedor
  features/notifications/          sino e lista de notificações
  features/orders/                 formulário, resultado e envio das cotações
  features/suppliers/              mapa e busca de atacadistas para o dono convidar
  features/quotes/lib/             custo real, limites e ranking (sem IA)
  features/extraction/lib/         leitura das respostas com o Gemini
  features/conversation/           conversa com o fornecedor no WhatsApp
  features/negotiation/lib/        contrapropostas e aprovação da compra
  lib/gemini.ts                    cliente do Gemini
```

As tabelas ficam em `supabase/migrations/20261206000000_cotacoes.sql`, `20261206000100_offer_extractions.sql`, `20261206000200_negociacao.sql`, `20261206000300_conversa.sql`, `20261207000000_recusa.sql` e `20261209000000_conta.sql`, que rodam depois das anteriores.

## Contribuidores e Responsabilidades

As frentes de trabalho do projeto estão organizadas abaixo. Cada integrante lidera uma frente, com decisões principais revisadas por todo o grupo.

| Frente | Responsabilidade | Responsável |
| :--- | :--- | :--- |
| **Agente e negociação** | Lógica de decisão, limites e contrapropostas | Leonardo Arazo de Oliveira Araújo |
| **Fornecedores e dados** | Busca de fornecedores e extração inteligente das ofertas | Pedro Marx Amaral Abreu |
| **Canais de mensagem** | Integração total com **WhatsApp** e e-mail; acompanhamento do fluxo | Miguel Rangel |
| **Produto e back-end** | Fluxo de onboarding, telas, API e banco de dados | Ana Beatriz Ribeiro Garcia |
| **Registro e qualidade** | Documentação, testes automatizados e métricas | Larissa Lumi Hayakawa de Sá |
