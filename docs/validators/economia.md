\# Validador: Economia do restaurante



Referência: `docs/resources/economia.md`



\## Critérios de aceite



1\. \*\*Cálculo correto:\*\* a economia de cada pedido corresponde exatamente a

&#x20;  `limite do pedido − custo real da oferta aprovada`, em centavos, reaproveitando

&#x20;  `abaixoDoLimiteCentavos` / `calcularCustoReal` sem duplicar a fórmula.

2\. \*\*Apenas pedidos comprados:\*\* pedidos em aberto, cancelados ou encerrados sem oferta

&#x20;  aprovada não entram no total nem nos gráficos.

3\. \*\*Agrupamentos corretos:\*\*

&#x20;  - a soma por mês agrupa os valores pela data da compra;

&#x20;  - a soma por categoria agrupa os valores pela categoria do pedido;

&#x20;  - a soma dos meses e a soma das categorias batem com o total geral.

4\. \*\*Histórico completo:\*\* a consulta busca todos os pedidos comprados do restaurante, sem

&#x20;  ficar limitada aos 50 pedidos mais recentes do painel.

5\. \*\*Isolamento de conta:\*\* a rota `/savings` exige login de restaurante (`exigirRestaurante`)

&#x20;  e exibe apenas pedidos pertencentes ao restaurante logado. O item "Economia" no menu aparece

&#x20;  somente para contas de restaurante (`soRestaurante: true`).

6\. \*\*Estado vazio:\*\* com um restaurante sem nenhuma compra aprovada, a página carrega sem

&#x20;  erros e informa claramente que ainda não há dados.

7\. \*\*Responsividade e tema:\*\* a tela e os gráficos ficam legíveis e sem quebra de layout no

&#x20;  celular e no modo escuro (`docs/resources/tema.md`).

8\. \*\*Qualidade e testes:\*\*

&#x20;  - testes unitários cobrindo pedidos sem compra, vários meses, várias categorias e economia

&#x20;    igual a zero;

&#x20;  - `npm run lint`, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`,

&#x20;    `npm run test:coverage` e `npm run build` passando sem erros.

