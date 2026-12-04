# Persistência do onboarding no Supabase

| Campo | Valor |
| :--- | :--- |
| RN | Ana Beatriz Ribeiro Garcia |
| RT | Ana Beatriz Ribeiro Garcia |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/integracao-banco-dados` |
| sql_path | `supabase/migrations/0001_init.sql` |
| Status | implementado |

## Objetivo

Persistir as respostas do onboarding conversacional no Supabase. Ao concluir o
credenciamento, os dados de um **fornecedor** ou de um **restaurante** são gravados
no banco (um registro por CNPJ).

## Arquitetura (opção B — via back-end)

O browser nunca fala direto com o Supabase. Dois endpoints no servidor:

```
Front (OnboardingChat)
  → GET  /api/cnpj/{cnpj}     consulta a BrasilAPI (existência + situação + endereço)
  → POST /api/onboarding      valida (Zod), revalida o CNPJ e grava no Supabase
    → Supabase (service_role) insert em suppliers | restaurants
```

- A `SUPABASE_SERVICE_ROLE_KEY` existe **apenas no servidor** (nunca no bundle do cliente);
  `src/lib/supabase/server.ts` usa `import "server-only"`.
- Sem autenticação de usuário nesta fase: o cadastro é anônimo. RLS fica desligado e o
  `service_role` recebe GRANT explícito; o único ponto de escrita é a Route Handler.

## Variáveis de ambiente

Arquivo `.env.local` (coberto por `.gitignore` via `.env*.local`):

```
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...   # chave SECRETA (não a publishable/anon)
```

Um `.env.example` versionado documenta as chaves sem valores.

## Validação de CNPJ (BrasilAPI)

O CNPJ não é validado por formato no nosso lado — a BrasilAPI é a fonte da verdade.

- `GET /api/cnpj/{cnpj}` (`src/lib/cnpj/service.ts`) consulta `brasilapi.com.br/api/cnpj/v1/{cnpj}`
  (envia `User-Agent`, sem o qual a API recusa chamadas do servidor).
- Exige **situação cadastral = ATIVA**; caso contrário, bloqueia.
- Retorna razão social e endereço em partes separadas: `logradouro`, `numero`,
  `complemento`, `bairro`, `municipio`, `uf` (sem CEP).
- Respostas do endpoint: `200 { data }`, `404 inexistente`, `422 inativa`, `502 falha de API`.

No front, o card `CnpjConfirm` mostra a razão social (somente leitura) e o endereço
**editável**; ao confirmar, revalida número (dígitos ou "S/N") e UF (lista das 27 UFs).
Se a consulta falhar, o campo é bloqueado e o usuário recomeça pelo botão "Cadastrar um novo".

No `POST /api/onboarding`, o CNPJ é **revalidado** na BrasilAPI (não confia no cliente).

## Persistência local (rascunho)

O progresso é salvo em `localStorage` (`barato.onboarding.v1`) para não se perder ao
recarregar durante o preenchimento. Após a conclusão bem-sucedida, o rascunho é apagado.

## Mapeamento respostas → tabelas

O estado do onboarding (`Answers`) é convertido no servidor por
`src/features/onboarding/lib/mapToDb.ts`. Razão social e endereço vêm do CNPJ (confirmados
no card), não são perguntas do chat.

### Comum às duas tabelas

| Resposta (id) | Coluna |
| :--- | :--- |
| `nomeFantasia` | `nome` |
| `cnpj` | `cnpj` (unique) |
| `razaoSocial` | `razao_social` |
| `logradouro` | `logradouro` |
| `numero` | `numero` |
| `complemento` | `complemento` (único opcional) |
| `bairro` | `bairro` |
| `municipio` | `municipio` |
| `uf` | `uf` |
| `nomeResponsavel` | `responsavel` |
| `telefone` | `telefone` |
| `email` | `email` |
| `canais` | `canais` (text[]) |

### Fornecedor (`tipoConta = "fornecedor"`) → `suppliers`

| Resposta (id) | Coluna |
| :--- | :--- |
| `categorias` | `categorias` (text[]) |
| `produtos` | `produtos` |
| `pedidoMinimo` | `pedido_minimo` (numeric) |
| `formasPagamento` | `formas_pagamento` (text[]) |
| `regioesAtende` | `regioes_atende` (text[], UFs) |
| `tipoEntrega` | `tipo_entrega` (enum delivery_type) |
| `diasEntrega` | `dias_entrega` (text[]) |

### Restaurante (`tipoConta = "restaurante"`) → `restaurants`

| Resposta (id) | Coluna |
| :--- | :--- |
| `tipoEstabelecimento` | `tipo_estabelecimento` (enum establishment_type) |
| `diasRecebimento` | `dias_recebimento` (text[]) |
| `horarioInicio` | `horario_inicio` (HH:MM) |
| `horarioFim` | `horario_fim` (HH:MM) |
| `restricaoCaminhoes` (`sim`/`nao`) | `restricao_caminhoes` (bool) |
| `restricaoCaminhoesDetalhe` | `restricao_detalhe` (obrigatório quando restrição = sim) |
| `receberOfertas` (`sim`/`nao`) | `receber_ofertas` (bool) |

## Validação (Zod, `src/features/onboarding/lib/onboardingSchema.ts`)

Discriminada por `tipoConta`, campo a campo:

- `nomeFantasia`, `nomeResponsavel`, `razaoSocial`: texto não vazio.
- `telefone`: formato BR (≥10 dígitos com DDD). `email`: formato de e-mail.
- Endereço: logradouro/bairro/municipio obrigatórios; `numero` dígitos ou "S/N";
  `uf` entre as 27 UFs; `complemento` opcional.
- `canais`, `categorias`, `formasPagamento`, `diasEntrega`, `diasRecebimento`,
  `regioesAtende`: arrays com ao menos um item (valores do catálogo).
- `horarioInicio`/`horarioFim`: HH:MM 24h.
- `tipoEstabelecimento`, `tipoEntrega`: seleção obrigatória.

## Contrato da API

`POST /api/onboarding` — body `{ answers }`:
- `201 { id, tipo }` em sucesso.
- `400 { error, errors }` quando a validação Zod falha (erros por campo).
- `409 { error, errors: { cnpj } }` quando o CNPJ já está cadastrado.
- `422 { error, errors: { cnpj } }` quando o CNPJ não existe ou não está ATIVA.
- `502` quando a BrasilAPI falha.
- `500` em erro de gravação (o erro real é logado no terminal do servidor).

## Arquivos de código

| Arquivo | Papel |
| :--- | :--- |
| `src/lib/supabase/server.ts` | Cliente Supabase do servidor (service role, server-only) |
| `src/lib/cnpj/service.ts` | Consulta e validação de CNPJ na BrasilAPI |
| `src/app/api/cnpj/[cnpj]/route.ts` | Route Handler `GET` do CNPJ |
| `src/app/api/onboarding/route.ts` | Route Handler `POST` (valida, revalida CNPJ, grava) |
| `src/features/onboarding/lib/onboardingSchema.ts` | Schema Zod de validação |
| `src/features/onboarding/lib/mapToDb.ts` | Converte `Answers` em linhas das tabelas |
| `src/features/onboarding/lib/validators.ts` | Validações puras (e-mail, telefone, UF, número) |
| `src/features/onboarding/lib/fetchCnpj.ts` | Cliente do front para `GET /api/cnpj` |
| `src/features/onboarding/lib/submitOnboarding.ts` | Cliente do front para `POST /api/onboarding` |
| `.env.example` | Documenta as variáveis de ambiente |

## Fora de escopo nesta fase

- Autenticação e RLS.
- Filiais/unidades (seria outro cadastro).
- Rascunho parcial (salvar a cada passo).
- Tabela de produtos estruturada (produtos seguem como texto livre).
- Seleção de regiões por mapa (hoje é seleção de UFs agrupadas por região).
