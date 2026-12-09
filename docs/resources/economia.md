\# Economia do restaurante



| Campo | Valor |

| :--- | :--- |

| RN | Leonardo Arazo de Oliveira Araújo |

| RT | Larissa Lumi Hayakawa de Sá |

| Repositórios afetados | `Barato.ai` (front + lógica de servidor) |

| Branch | `feat/economia` |

| sql\_path | — (usa as tabelas de `cotacoes.md` e `negociacao.md`) |

| Status | em desenvolvimento |



\## Objetivo



Em `/savings`, o dono do restaurante acompanha quanto economizou nas compras fechadas:

o total acumulado, o valor por mês e o valor por categoria.



\## Regras de negócio



\- \*\*Fórmula:\*\* `economia = limite do pedido − custo real da oferta aprovada`.

\- \*\*Reaproveitamento:\*\* o cálculo usa `abaixoDoLimiteCentavos` (`src/features/dashboard/lib/resumo.ts`),

&#x20; que já calcula limite menos custo real com `calcularCustoReal` e `calcularLimiteCentavos`

&#x20; (`src/features/quotes/lib/`).

\- \*\*Precisão:\*\* todas as somas são feitas em inteiros (centavos), sem ponto flutuante (`cotacoes.md`).

\- \*\*Pedidos sem compra:\*\* pedidos em aberto, cancelados ou encerrados sem oferta aprovada

&#x20; (`approved\_offer\_id` nulo) ficam fora da conta.

\- \*\*Agrupamento por mês:\*\* usa a data da compra.

\- \*\*Agrupamento por categoria:\*\* usa a `categoria` do pedido (`purchase\_requests.categoria`).

\- \*\*Isolamento:\*\* cada restaurante vê apenas os dados dos próprios pedidos.



\## Busca de dados



O painel (`/dashboard`) carrega apenas os 50 pedidos mais recentes (`painel.md`). Para que o

acumulado e os gráficos reflitam todo o histórico, `/savings` faz uma consulta própria buscando

todos os pedidos comprados do restaurante logado.



\## Tela e navegação



\- \*\*Acesso:\*\* exige conta de restaurante (`exigirRestaurante("/savings")`).

\- \*\*Menu:\*\* item "Economia" em `src/components/layout/Navegacao.tsx` com `soRestaurante: true`.

\- \*\*Visualização:\*\* exibe o total economizado, o gráfico por mês e o gráfico por categoria.

\- \*\*Estado vazio:\*\* quando o restaurante ainda não tem nenhuma compra aprovada, a tela exibe

&#x20; uma mensagem informando que ainda não há economia registrada.

\- \*\*Gráficos:\*\* feitos com SVG ou CSS simples, sem dependência nova. \*(Atualizar esta linha

&#x20; caso alguma biblioteca de gráficos seja adicionada ao `package.json`.)\*

\- \*\*Tema e responsividade:\*\* funciona no celular e nos modos claro e escuro (`tema.md`).



\## Arquivos previstos



| Arquivo | Papel |

| :--- | :--- |

| `src/app/(private)/savings/page.tsx` | Página `/savings` (server component com `exigirRestaurante`) |

| `src/features/savings/lib/` | Lógica pura (total, soma por mês e por categoria em centavos) e consulta de pedidos comprados |

| `src/features/savings/lib/\*.test.ts` | Testes unitários da lógica pura |

| `src/features/savings/components/` | Componentes visuais dos resumos e gráficos |

| `src/components/layout/Navegacao.tsx` | Adição do item "Economia" (`soRestaurante: true`) |



\## Fora de escopo nesta fase



\- Comparação entre a primeira oferta do fornecedor e o valor final da compra.

\- Exportação de relatórios (CSV ou PDF).

\- Filtros por período personalizado.

