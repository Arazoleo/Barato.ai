# Validador: Radar de demanda

Recurso: `docs/resources/radar-demanda.md`.

## Automáticos

- [ ] `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run lint`, `npm run test:coverage` e `npm run build` passam.
- [ ] `montarNecessidades`: itens de várias categorias entram; quantidade total calculada como no pedido; item sem produto fica de fora; data passada vira nula.
- [ ] `resumirDemanda`: agrupa "Tomates" e "tomate", soma por unidade, conta restaurantes sem repetir, marca as categorias do fornecedor.
- [ ] `soNumerosDosFatos`: recusa texto com número que não está nos fatos; `respostaSegura` continua passando nos testes.
- [ ] Rotas `/api/needs` e `/api/radar/*`: 401 sem login ou com a conta do outro tipo; 400 com corpo inválido.
- [ ] `POST /api/radar/proposals`: 404 para restaurante sem `receber_ofertas`; 409 com proposta nas últimas 24 h; 201 no caso válido.
- [ ] O radar não devolve nome nem id de restaurante sem `receber_ofertas`.

- [ ] `pedidoDaProposta`: escolhe a primeira categoria do fornecedor com necessidade; itens sem preço máximo; sem necessidade da categoria, usa a primeira categoria do fornecedor sem itens.
- [ ] `POST /api/orders` com `propostaId` do próprio restaurante chama `aceitarConvite` com o fornecedor da proposta; de outro restaurante, não chama; `propostaId` inválido dá 400.

## Manuais (Leonardo)

- [ ] Rodar o SQL no Supabase.
- [ ] Como restaurante: escrever "30 kg de tomate e 10 kg de muçarela pra sexta" e ver as duas necessidades.
- [ ] Como fornecedor da mesma UF: ver o calor no bairro, o "Em alta", a análise e o restaurante na lista.
- [ ] "Escrever com IA", editar e enviar; o restaurante vê a proposta no card e no sino.
- [ ] Desligar "Receber propostas": o restaurante some da lista, mas o calor do bairro continua.
- [ ] Na proposta, "Cotar com o agente" abre a janela de conexão direta preenchida (itens, preço sugerido, data); "Conectar agora" manda a cotação só para o fornecedor da proposta (nenhum outro) e abre a conversa do agente com ele.
- [ ] Automático: `conexaoDireta.test.ts`, `api/needs/proposals/[id]/route.test.ts` e `api/orders/route.test.ts` passam.
