# docs/resources — Fonte Única da Verdade (SSOT)

Este diretório consolida o entendimento funcional do ecossistema **Barato.ai**. Toda mudança de código nasce primeiro como documento aqui e só depois evolui para implementação (ver `AGENTS.md` na raiz).

## Convenção dos documentos

Cada recurso/feature é um arquivo Markdown próprio, com contexto funcional isolado. Todo documento começa com uma tabela de controle de versão:

| Campo | Significado |
| :--- | :--- |
| RN | Responsável de Negócio |
| RT | Responsável Técnico |
| Repositórios afetados | Repositórios que a mudança toca |
| Branch | Branch de trabalho |
| sql_path | Caminho do script SQL, quando há banco |
| Status | `rascunho` · `aprovado` · `implementado` |

## Índice

| Documento | Domínio |
| :--- | :--- |
| `homescreen.md` | Tela inicial |
| `tema.md` | Modo claro e escuro |
| `conta.md` | Conta, login e dono do pedido |
| `painel.md` | Painel, pedidos ao vivo e conversas |
| `notificacoes.md` | Sino e lista de notificações |
| `backend-supabase.md` | Persistência do onboarding no Supabase (API + banco) |
| `whatsapp-integracao.md` | Integração com WhatsApp pela Evolution API (webhook + banco) |
| `cotacoes.md` | Pedidos, cotações e ofertas: modelo de dados, custo real e ranking |
| `pedidos.md` | Tela de pedidos, busca de fornecedores e envio das cotações |
| `pedido-inteligente.md` | Preenchimento do pedido por texto, áudio, foto ou PDF com o Gemini |
| `busca-fornecedores.md` | Busca de atacadistas da cidade nos dados abertos de CNPJ, para o dono convidar |
| `convite-pedido.md` | Convite de fornecedor para um pedido aberto, pelo mapa |
| `copiloto-preco.md` | Faixa de preço do mercado e aviso sobre o limite no novo pedido |
| `radar-demanda.md` | Necessidades dos restaurantes, radar e propostas dos fornecedores |
| `extracao-ofertas.md` | Extração de ofertas de texto, áudio, foto e PDF com o Gemini |
| `negociacao.md` | Contrapropostas automáticas e aprovação da compra pelo dono |
| `recusa.md` | Recusa de uma oferta pelo dono e retomada da negociação |
| `avaliacao-fornecedor.md` | Avaliação do fornecedor após a entrega e média no card da oferta |
| `conversa.md` | Conversa natural com o fornecedor no WhatsApp: lotes de mensagens, memória e respostas da IA |
| `qualidade-testes.md` | Testes automatizados e CI |
| `qualidade-lint.md` | Lint (análise estática) com as regras do `AGENTS.md` no CI |
| `qualidade-cobertura.md` | Métricas de cobertura de testes no CI e meta de 100% no Custo Real |
| `qualidade-dependencias.md` | Vulnerabilidades em dependências (`npm audit`) |
| `tech-debt.md` | Registro de débito técnico: remoção, refatoração, defeitos e riscos (regra 9 do SOP) |
| `economia.md` | Total economizado pelo restaurante e gráficos por mês e por categoria (`/savings`) | em desenvolvimento |

## Nomes no código (decisão de Leonardo em 08/12/2026)

Pastas em inglês, inclusive as das páginas, que formam os endereços (`/orders`, `/dashboard`). Arquivos, funções e
textos continuam em português. `/pedidos/...` redireciona para `/orders/...`.

## Validação

Os critérios de aceite de cada feature ficam em `docs/validators/`, com o mesmo nome base do documento de recurso.
