# Validador — Cotações: modelo de dados, custo real e ranking

Recurso correspondente: `docs/resources/cotacoes.md`.

## Critérios automáticos

| # | Critério | Como verificar |
| :--- | :--- | :--- |
| 1 | Projeto compila, sem imports ou variáveis não usados | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` sai com código 0 |
| 2 | Lint, testes e build passam | `npm run lint`, `npm test` e `npm run build` saem com código 0 |
| 3 | 100% de cobertura | `npx vitest run src/features/cotacoes --coverage --coverage.include='src/features/cotacoes/lib/**/*.ts' --coverage.thresholds.100` sai com código 0 |
| 4 | Exemplo do recurso | Custos de 294,70 (A), 280,00 (B) e 210,00 (C); ranking B, A; C fora, com 90,00 faltando |
| 5 | Embalagem fechada | 50 kg em caixas de 20 kg = 3 caixas; 40 kg = 2 caixas |
| 6 | Fracionável | 2,5 kg a 4,80 o kg = 12,00; 0,333 kg a 10,00 o kg = 3,33 |
| 7 | Valores inválidos geram erro | Preço 0 ou negativo, quantidade 0 (divisão por zero) ou negativa, e frete, taxa ou pedido mínimo negativo |
| 8 | Frete nulo não é grátis | `frete` nulo: custo nulo e motivo `frete_nao_informado`; `frete` 0: custo calculado |
| 9 | Cada motivo de elegibilidade | Um teste por motivo e um com vários motivos juntos |
| 10 | Valor igual ao limite é aceito | Preço igual a `preco_max`, entrega em `entrega_ate`, soma igual ao pedido mínimo e `valida_ate` hoje |
| 11 | Dados do cadastro como padrão | Sem pedido mínimo ou formas de pagamento na oferta, valem os do fornecedor |
| 12 | Desempates | Custo igual: maior prazo de pagamento, depois entrega mais cedo, depois oferta mais antiga |
| 13 | Listas vazias | Nenhuma oferta, ou nenhuma elegível, devolve ranking vazio, sem erro |
| 14 | Migration pode rodar de novo | Aplicar `20261206000000_cotacoes.sql` duas vezes não gera erro nem apaga dados |
| 15 | Banco recusa dados inválidos | Frete negativo, quantidade 0, unidade fora do catálogo e cotação repetida para o mesmo par violam restrições |
| 16 | Acesso restrito | RLS ligado nas cinco tabelas; `anon` e `authenticated` não leem nenhuma linha |

Os critérios 14 a 16 rodam num Postgres descartável, preparado como em
`docs/validators/whatsapp-integracao.md`.

## Critérios funcionais (teste manual)

| # | Cenário | Resultado esperado |
| :--- | :--- | :--- |
| 1 | RN confere à mão um pedido com três itens e três ofertas | Custos e ranking iguais aos do sistema |

## Rastreabilidade

| Critério | Seção do recurso |
| :--- | :--- |
| Automáticos 1 a 3 | Arquivos previstos |
| Automáticos 4 a 8, funcional 1 | Custo real |
| Automáticos 9 a 11 | Elegibilidade |
| Automáticos 12 e 13 | Ranking |
| Automáticos 14 a 16 | Modelo de dados |
