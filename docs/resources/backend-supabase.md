# Persistência do onboarding no Supabase

| Campo | Valor |
| :--- | :--- |
| RN | Ana Beatriz Ribeiro Garcia |
| RT | Ana Beatriz Ribeiro Garcia |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `main` |
| sql_path | `supabase/migrations/0001_init.sql` |
| Status | rascunho |

## Objetivo

Persistir as respostas do onboarding conversacional no Supabase. Ao concluir o
credenciamento, os dados de um **fornecedor** ou de um **restaurante** são gravados
no banco, junto dos endereços de filiais/unidades.

## Arquitetura (opção B — via back-end)

O browser nunca fala direto com o Supabase. O fluxo é:

```
Front (OnboardingChat)
  → POST /api/onboarding            (Route Handler do Next.js, lado servidor)
    → Supabase (service_role key)   (insert em suppliers | restaurants + addresses)
```

- A `SUPABASE_SERVICE_ROLE_KEY` existe **apenas no servidor** (nunca no bundle do cliente).
- Sem autenticação de usuário nesta fase: o cadastro é anônimo. Não há RLS, pois as
  tabelas não são expostas ao browser — o único ponto de escrita é a Route Handler.

## Variáveis de ambiente

Arquivo `.env.local` (já coberto por `.gitignore` via `.env*.local`):

```
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
```

Um `.env.example` versionado documenta as chaves sem valores.

## Persistência local (rascunho)

O progresso é salvo em `localStorage` (`barato.onboarding.v1`) para não se perder
ao recarregar durante o preenchimento. Após a **conclusão bem-sucedida** (gravação
no banco), o rascunho é apagado, de modo que uma nova visita começa do zero.

## Mapeamento respostas → tabelas

O estado do onboarding (`Answers`) é convertido no servidor. Decisão de modelagem:
o endereço principal passa a ser coletado como **`cep` + `numero`** no front, para
bater com o schema (antes era um campo `endereco` único).

### Fornecedor (`tipoConta = "fornecedor"`) → tabela `suppliers`

| Resposta (id) | Coluna |
| :--- | :--- |
| `nomeFantasia` | `nome` |
| `cnpj` | `cnpj` |
| `razaoSocial` | `razao_social` |
| `cep` | `cep` |
| `numero` | `numero` |
| `nomeResponsavel` | `responsavel` |
| `telefone` | `telefone` |
| `email` | `email` |
| `temFiliais` (`sim`/`nao`) | `tem_filiais` (bool) |
| `categorias` | `categorias` (text[]) |
| `produtos` | `produtos` |
| `pedidoMinimo` | `pedido_minimo` (numeric) |
| `formasPagamento` | `formas_pagamento` (text[]) |
| `regioesAtende` | `regioes_atende` |
| `tipoEntrega` | `tipo_entrega` (enum) |
| `diasEntrega` | `dias_entrega` (text[]) |
| `canais` | `canais` (text[]) |

### Restaurante (`tipoConta = "restaurante"`) → tabela `restaurants`

| Resposta (id) | Coluna |
| :--- | :--- |
| `nomeFantasia` | `nome` |
| `cnpj` | `cnpj` |
| `razaoSocial` | `razao_social` |
| `cep` | `cep` |
| `numero` | `numero` |
| `nomeResponsavel` | `responsavel` |
| `telefone` | `telefone` |
| `email` | `email` |
| `tipoEstabelecimento` | `tipo_estabelecimento` (enum) |
| `temFiliais` (`sim`/`nao`) | `tem_unidades` (bool) |
| `diasRecebimento` | `dias_recebimento` (text[]) |
| `horariosRecebimento` | `horarios_recebimento` |
| `restricaoCaminhoes` (`sim`/`nao`) | `restricao_caminhoes` (bool) |
| `restricaoCaminhoesDetalhe` | `restricao_detalhe` |
| `receberOfertas` (`sim`/`nao`) | `receber_ofertas` (bool) |
| `canais` | `canais` (text[]) |

### Filiais / unidades → tabela `addresses`

Quando `temFiliais = "sim"`, o texto livre de `enderecosFiliais` é quebrado por
linha/`;` e cada endereço vira uma linha em `addresses` (coluna `texto`) com:
`owner_type` = `supplier` | `restaurant`, `owner_id` = id gerado, `is_matriz` = false.
O endereço principal (`cep` + `numero`) fica na própria tabela `suppliers`/`restaurants`.

## Contrato da API

`POST /api/onboarding`

Body (JSON): `{ answers: Answers }`

Respostas:
- `201` `{ id, tipo }` em sucesso.
- `400` quando faltam campos obrigatórios ou `tipoConta` é inválido.
- `500` em erro de persistência.

## Arquivos de código previstos

| Arquivo | Papel |
| :--- | :--- |
| `src/lib/supabase/server.ts` | Cliente Supabase do servidor (service role) |
| `src/features/onboarding/lib/mapToDb.ts` | Converte `Answers` em linhas das tabelas |
| `src/app/api/onboarding/route.ts` | Route Handler `POST` |
| `src/features/onboarding/lib/submitOnboarding.ts` | `fetch` do front para a API |
| `.env.example` | Documenta as variáveis de ambiente |

Alterações em arquivos existentes:
- `onboardingFlow.ts`: endereço vira `cep` + `numero` (remove campo `endereco`).
- `cnpjLookup.ts`: autopreenche `cep` e `numero` (em vez de `endereco`).
- `useOnboardingFlow.ts` / `OnboardingChat.tsx`: `complete()` chama a API antes de ir para `DONE`.

## Fora de escopo nesta fase

- Autenticação e RLS.
- Rascunho parcial (salvar a cada passo).
- Tabela de produtos estruturada (produtos seguem como texto livre).
- Seleção de regiões por mapa.
