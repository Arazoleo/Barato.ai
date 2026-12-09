# Débito técnico — registro

| Campo | Valor |
| :--- | :--- |
| RN | Pedro Marx Amaral Abreu |
| RT | Pedro Marx Amaral Abreu |
| Repositórios afetados | `Barato.ai` |
| Branch | `develop` (atualizado pelo PR de cada entrega) |
| sql_path | — |
| Status | em acompanhamento |

Registro único de débito técnico do projeto. Atende à regra 9 do `AGENTS.md` (candidatos a
remoção e código duplicado) e a amplia para outros tipos de débito — defeitos conhecidos,
riscos, documentação, processo — classificados conforme a taxonomia abaixo.

- **Qualquer membro (ou IA) pode registrar itens**, seguindo o formato da tabela.
- A curadoria (classificação, prioridade, histórico) é da frente **Registro e qualidade**.
- **Nada é corrigido sem aprovação do dono indicado** e a atualização do documento de
  recurso correspondente em `docs/resources/`.

## Classificação

**Tipo** — taxonomia de débito técnico de Alves et al. (2014), *Towards an Ontology of
Terms on Technical Debt* (MTD Workshop):

| Tipo | Significado neste projeto |
| :--- | :--- |
| Código | Duplicação, estilo, complexidade, exports desnecessários |
| Design | Decisões de modelagem que dificultam evolução |
| Infraestrutura | Configuração de ambiente, banco, migrations, segurança de configuração |
| Build | Dependências, ferramentas de build e análise estática |
| Teste | Ausência ou insuficiência de testes automatizados |
| Documentação | Documentos ausentes, desatualizados ou incorretos |
| Processo | Regras de trabalho ausentes ou não seguidas |
| Defeito | Comportamento incorreto conhecido e ainda não corrigido |

**Prioridade** — `alta` (risco de perda de dados, segurança ou dado incorreto) ·
`média` (atrapalha evolução ou trabalho da equipe) · `baixa` (melhoria sem impacto imediato).

**Status** — `candidato` · `aprovado` · `em andamento` · `resolvido` · `descartado` (com motivo).

## Itens abertos

| # | Tipo | Prioridade | Item | Evidência | Dono | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| TD-01 | Código | baixa | Mensagem de erro genérica em falha de gravação não tratada | `src/app/api/onboarding/route.ts` retorna `500 "Falha ao gravar o cadastro."` para qualquer erro do Supabase fora do `23505`. Proposta: mapear mais códigos (ex.: violação de enum) para mensagens específicas | Ana | candidato |
| TD-02 | Design | baixa | `horario_inicio`/`horario_fim` como `text` | `supabase/migrations/0001_init.sql` grava "HH:MM" como texto. Avaliar `time` nativo se houver ordenação/consulta por horário | Ana | candidato |
| TD-03 | Código | baixa | `complemento` sem limpeza de espaços no banco | Vem da BrasilAPI/edição do usuário como texto livre. Revisitar se gerar inconsistência | Ana | candidato |
| TD-04 | Build | baixa | Dependência `@supabase/ssr` sem uso | Declarada em `dependencies`, nenhum arquivo a importa (busca e `knip`, 03/12/2026). Recurso: `backend-supabase.md` | Ana | candidato |
| TD-05 | Código | baixa | `export` usado só no próprio arquivo | `knip` (03/12/2026): `isAnswered` (`lib/flow.ts`), `UFS` (`lib/validators.ts`), `CnpjStatus`/`SubmitStatus` (`hooks/useOnboardingFlow.ts`), `FetchCnpjResult` (`lib/fetchCnpj.ts`), `SubmitResult` (`lib/submitOnboarding.ts`), `CnpjEndereco`/`CnpjInfo`/`CnpjLookupResult` (`src/features/onboarding/lib/cnpj/service.ts`) | Ana | candidato |
| TD-06 | Código | média | Limpeza do CNPJ repetida | `replace(/[^a-zA-Z0-9]/g, "")` em `src/features/onboarding/lib/cnpj/service.ts`, `lib/fetchCnpj.ts` e `fieldFormats.ts` (`maskCnpj`). Extrair função em `validators.ts`, ao lado de `onlyDigits` — a mesma função resolve TD-10 | Ana | candidato |
| TD-07 | Código | baixa | Lista de UFs em dois lugares | `UFS` (`lib/validators.ts`) e `ufsPorRegiao` (`config/onboardingFlow.ts`) repetem as 27 siglas | Ana | candidato |
| TD-09 | Infraestrutura | **alta** | Migration `0001_init.sql` é destrutiva | Começa com `drop table if exists suppliers cascade` / `restaurants` e `drop type ... cascade`. Reexecutar apaga todos os cadastros (e, pelo `cascade`, o que depender deles) | Ana | candidato |
| TD-10 | Defeito | média | CNPJ gravado sem normalização | `route.ts` valida com `lookupCnpj` (que normaliza), mas `mapToDb.ts` grava `str(answers, "cnpj")` cru. Pelo front o CNPJ chega sempre mascarado; uma chamada direta a `POST /api/onboarding` sem máscara grava o mesmo CNPJ de novo, sem disparar o `409` | Ana | candidato |
| TD-13 | Infraestrutura | média | Convenções de migration divergentes | `0001_init.sql` (sequencial, RLS desligado) × `20261126000000_*.sql` / `20261202000000_*.sql` (timestamp, RLS ligado) | Ana + Miguel | candidato |
| TD-14 | Processo | média | Git Flow incompleto | `docs/best-practices.md` não define promoção `develop → main`, `release/`/`hotfix/`, estratégia de merge; documenta `feature/`, equipe usa `feat/`. Sintomas: este arquivo foi criado em paralelo em três branches (03/12/2026); `547c895`, `565cd79` e `e4523c8` foram direto para a `develop`, sem PR nem revisão, e a reorganização de pastas quebrou os imports dos testes do PR aberto (04/12/2026). Pedir *branch protection* na `develop`/`main` (CI verde + 1 aprovação) | Grupo | candidato |
| TD-15 | Processo | média | `AGENTS.md` com placeholders e sem code style | Tabela de code style aponta para `[REPOSITORIO_BACKEND]`/`[REPOSITORIO_FRONTEND]`; os arquivos `.agents/*code-style.md` não existem | Grupo | candidato |
| TD-16 | Documentação | média | README com responsáveis desatualizados | Tabela "Contribuidores e Responsabilidades" ainda atribui testes à Larissa | Pedro (após confirmação do grupo) | candidato |
| TD-18 | Código | baixa | Regex de horário duplicada | `/^([01]\d|2[0-3]):[0-5]\d$/` em `fieldFormats.ts:62` e `onboardingSchema.ts:45`. Candidata a `isValidHorario` em `validators.ts` | Ana | candidato |
| TD-19 | Documentação | baixa | `docs/validators` é um arquivo vazio na `main` | `git ls-tree main` mostra `docs/validators` como blob. Já é diretório na `develop`; resolve na promoção `develop → main` | Grupo | candidato |
| TD-20 | Infraestrutura | baixa | Container da Evolution recebe todos os segredos da aplicação | Desde `547c895`, `docker-compose.yml` usa `env_file: .env`, então o container recebe também `SUPABASE_SERVICE_ROLE_KEY` e `EVOLUTION_WEBHOOK_SECRET`, que ele não usa (só precisa de `AUTHENTICATION_API_KEY`). Só afeta o ambiente local, mas viola o menor privilégio. Proposta: passar só a chave necessária em `environment:` (`AUTHENTICATION_API_KEY: ${AUTHENTICATION_API_KEY}`) | Ana + Miguel | candidato |
| TD-21 | Documentação | baixa | Mensagem de erro cita `.env.local` | `src/lib/supabase/server.ts:21` manda "configure .env.local", mas desde `547c895` as variáveis ficam em `.env`. Funciona (o Next lê os dois), só a orientação ficou desatualizada | Ana | candidato |
| TD-24 | Teste | média | Lógica do servidor sem testes | Relatório de cobertura (`npm run test:coverage`, 06/12/2026) com 0%: `features/orders/lib` (`buscarPedido.ts`, `enviarCotacoes.ts`, `encerrarPedido.ts`, `acaoDoPedido.ts`, `postJson.ts`) e as rotas `app/api/orders/**`; após o PR #8, também `features/orders/lib/enviarERegistrar.ts` e `features/negotiation/lib` (`negociar.ts`, `aprovarOferta.ts`, `enviarAvisosFinais.ts`); após os PRs #13 e #14, também `features/conversation/lib` (`lote.ts`, `mensagens.ts`). A parte de Pedro (`api/cnpj`, `fetchCnpj`, `submitOnboarding`, `evolution`, `supabase/server`) foi resolvida na branch `feat/testes-servidor` (ver histórico). Os de pedidos e negociação enviam WhatsApp aos fornecedores. Recurso: `qualidade-cobertura.md` | Leonardo | candidato |
| TD-25 | Defeito | baixa | Cliente da Evolution não valida as variáveis de ambiente | `features/whatsapp/lib/evolution.ts` monta a URL com `process.env` direto: sem `EVOLUTION_API_URL`/`EVOLUTION_INSTANCE`, chama `"undefined/message/sendText/undefined"` e falha com erro de rede confuso, em vez de uma mensagem clara como a de `getSupabaseServer()`. Comportamento registrado em `evolution.test.ts` | Miguel | candidato |
| TD-28 | Infraestrutura | **alta** | Conta sem confirmação de e-mail nem recuperação de senha | Dependem de um serviço de envio de e-mail. Sem a confirmação, alguém pode se cadastrar com o CNPJ e o e-mail de outro. O limite de tentativas de login do Supabase é por IP, e todas saem do servidor do site. Resolver antes do uso real (`conta.md`) | Leonardo e Ana | candidato |
| TD-29 | Infraestrutura | média | Geocodificador da Esri sem chave | `features/suppliers/lib/localizacao.ts` usa `findAddressCandidates` sem token. Funciona, mas a documentação não deixa claro se é permitido; o resultado não é guardado. Antes do uso real, criar uma chave ou trocar de serviço | Leonardo | candidato |

## Resolvidos (histórico)

- Removida consulta de CNPJ direta no front (`cnpjLookup.ts`) — substituída por `/api/cnpj`.
- Removidos `isValidCnpj`, `isValidUf` (recriado quando necessário), `isValidCep`, `UFS` quando ficaram sem uso; depois `isValidUf`/`UFS` foram reintroduzidos para validação de endereço.
- Removidos `OnboardingInput` (tipo não usado) e os `export` desnecessários de `SupplierRow`/`RestaurantRow`.
- Removida a tabela `addresses` e o conceito de filiais (fora de escopo).
- Removido `src/lib/supabase/admin.ts`, da integração com WhatsApp. Duplicava o `getSupabaseServer()` de `src/lib/supabase/server.ts` e criava o cliente ao carregar o módulo, o que fazia o `npm run build` falhar sem as variáveis do Supabase. A integração passou a usar `getSupabaseServer()` e `SUPABASE_URL` (registrado em 02/12/2026, resolvido em 03/12/2026; recurso `whatsapp-integracao.md`, seção "Mudança: cliente do Supabase compartilhado"). Também registrado por Pedro em 03/12/2026 (build da wpp e cliente duplicado).
- `onlyDigits` duplicada em `src/lib/cnpjLookup.ts` e `src/lib/fieldFormats.ts`: resolvida pelo merge da `feat/integracao-banco-dados`, que deixou uma só definição em `src/features/onboarding/lib/validators.ts` (registrado em 02/12/2026, resolvido em 03/12/2026).
- Removidos os campos de tipo sem uso `instance` (`EvolutionWebhookBody`, em `src/app/api/webhooks/evolution/route.ts`) e `fileName` (`MediaContent`, em `src/lib/whatsapp/handle-message.ts`), na revisão para o merge na `develop` (03/12/2026). O evento completo continua salvo em `whatsapp_messages.payload`.
- `.gitignore` sem `.env` na banco-dados e risco de perdê-lo no conflito com a wpp: o merge na `develop` (PR #4) manteve `.env`, `.env*.local` e `.env.evolution` (registrado por Pedro em 03/12/2026, resolvido em 04/12/2026).
- `feat/integracao-wpp` criada a partir do commit inicial vazio, em conflito com a banco-dados: sincronizada com a `develop` e integrada pelo PR #4 (registrado por Pedro em 03/12/2026, resolvido em 04/12/2026).
- `backend-supabase.md` divergente do código (cep/`addresses`/filiais, contrato só `400`/`500`, `Branch: main`): atualizado por Ana em `6735c26` (registrado por Pedro em 03/12/2026, resolvido em 03/12/2026).
- README corrompido em `front`/`develop` (texto duplicado e comandos de terminal): corrigido na banco-dados (`91da8fd`) e levado à `develop` pelo PR #3 (registrado por Pedro em 03/12/2026, resolvido em 04/12/2026).
- `homescreen.md` vazio: documentado por Ana em `6735c26` (registrado por Pedro em 03/12/2026, resolvido em 03/12/2026).
- CNPJ duplicado retornando `500` genérico: passou a retornar `409 "Este CNPJ já está cadastrado."` (Ana, `f5b3d07`; registrado por Pedro em 03/12/2026, resolvido em 03/12/2026). Ver TD-10 para o caso com/sem máscara.
- TD-11, sem testes automatizados: Vitest com 128 testes unitários do onboarding e do WhatsApp (registrado por Pedro em 03/12/2026, resolvido pelo PR #5 em 05/12/2026; recurso `qualidade-testes.md`).
- TD-12, sem CI: workflow `.github/workflows/ci.yml` com typecheck, testes e build em todo PR e push para `develop`/`main` (registrado por Pedro em 03/12/2026, resolvido pelo PR #5 em 05/12/2026; recurso `qualidade-testes.md`).
- TD-22, mídia do WhatsApp perdida quando o download falhava: o bot agora pede para o remetente enviar de novo, em vez de ficar em silêncio (registrado e resolvido em 06/12/2026, branch `feat/cotacoes`; recurso `whatsapp-integracao.md`, seção "Mudança: extração de ofertas").
- TD-17, sem lint: ESLint 9 com a config do Next e as regras do `AGENTS.md`, rodando no CI e no build (registrado por Pedro em 03/12/2026, resolvido pelo PR #6 em 06/12/2026; recurso `qualidade-lint.md`). O TD-08 continua aberto: a regra `curly` fica em `warn` até a correção.
- TD-24, parte de Pedro: testes de `app/api/cnpj/[cnpj]/route.ts`, `fetchCnpj.ts`, `submitOnboarding.ts`, `whatsapp/lib/evolution.ts` e `lib/supabase/server.ts`, todos de 0% para 100% de linhas (registrado e resolvido em 06/12/2026, branch `feat/testes-servidor`; recurso `qualidade-testes.md`, seção "Mudança: TD-24"). A parte de pedidos e negociação continua aberta.
- TD-08, `if` sem chaves: as 18 ocorrências do onboarding viraram blocos de três linhas (o `eslint --fix` deixaria o corpo na mesma linha da abertura, o que o `AGENTS.md` também proíbe) e a regra `curly` passou de `warn` para `error`. Feito por Pedro, combinado com Ana (registrado em 03/12/2026, resolvido em 07/12/2026, branch `chore/lint-curly-postcss`; recurso `qualidade-lint.md`, seção "Mudança: TD-08").
- TD-27 (Build, alta), `postcss` vulnerável dentro do Next: `npm audit` apontava 1 alta e 1 moderada porque o `next@15.5.29` fixa o `postcss@8.4.31` (XSS e leitura de `.map`). O `npm audit fix --force` sugeria o Next 16, incompatível. Corrigido com `overrides` no `package.json`, que leva o Next ao `postcss@8.5.34` já usado no resto do projeto (registrado e resolvido em 07/12/2026 por Pedro, branch `chore/lint-curly-postcss`; recurso `qualidade-dependencias.md`).
- TD-23 (alta) e TD-26 (média), pedido criado e lista lida pela IA sem login: as rotas agora exigem conta de restaurante, e o pedido só abre para o dono (resolvidos em 08/12/2026, branch `feat/conta-painel-mapa`; recurso `conta.md`).
