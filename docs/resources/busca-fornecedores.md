# Busca de novos fornecedores

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/pedido-inteligente`; mapa em `feat/conta-painel-mapa` |
| sql_path | não se aplica |
| Status | aprovado |

## Objetivo

Em `/suppliers`, o dono vê no mapa atacadistas da categoria na cidade dele que ainda não
estão no Barato.ai e escolhe quem convidar.

## Decisões do RN (06/12/2026)

- **Fonte:** dados abertos de CNPJ da Receita Federal, pela API pública Minha Receita. Não há
  raspagem de sites, que quebra fácil e viola os termos do Google.
- **O bot não escreve para os fornecedores encontrados.** O convite sai do telefone do dono, um a
  um. Disparo para desconhecidos está fora do MVP (`README.md`) e pode bloquear o número.

## Fluxo

```
/suppliers → "Procurar no mapa" → localização do dono → cidade (Nominatim, do OpenStreetMap)
  → POST /api/suppliers → cidade recebida ou a do cadastro → código do município (IBGE)
  → empresas com o CNAE da categoria no município (Minha Receita)
  → tira inativas, sem telefone, já cadastradas e empresários individuais
  → o navegador localiza cada um pelo endereço (Esri) ou, se falhar, pelo CEP (AwesomeAPI)
globo girando → voo até a cidade, com radar → um pino por fornecedor
o dono liga, abre o próprio WhatsApp com o convite escrito ou copia o convite
```

Quem aceita se cadastra pelo onboarding e recebe os **próximos** pedidos. Desde 09/12/2026, a busca aberta a partir
de um pedido manda o convite daquele pedido, e quem aceita o recebe na hora (`convite-pedido.md`).

## Regras

| Categoria | CNAE principal (comércio atacadista) |
| :--- | :--- |
| Hortifruti | 4633-8/01 |
| Carnes e aves | 4634-6/01, 4634-6/02, 4634-6/99 |
| Peixes e frutos do mar | 4634-6/03 |
| Laticínios | 4631-1/00 |
| Bebidas | 4635-4/01, 4635-4/02, 4635-4/03, 4635-4/99 |
| Grãos e cereais | 4632-0/01, 4632-0/02, 4632-0/03 |
| Embalagens | 4686-9/02 |
| Congelados, mercearia e outros | 4639-7/01, 4639-7/02, 4691-5/00 |

- São lidas até 200 empresas e mostradas até 20: as mais próximas do dono ou, pela cidade do cadastro, com celular primeiro.
- "Perto de mim" é o padrão e pede permissão ao navegador. Se ela for negada, vale a cidade do cadastro, com aviso.
- A Receita guarda celulares antigos com 8 dígitos. Números que começam com 6 a 9 recebem o
  nono dígito e o botão do WhatsApp. Os outros são fixos: só "Ligar".
- Sem pedido escolhido, o convite diz a cidade, a categoria e o endereço do site. Não leva o nome do restaurante, os
  itens, os preços nem o link do pedido.
- O resultado fica em cache por 24 horas, por cidade e categoria.
- Telefone inventado, como 99999-9999, fica de fora.
- O pino mostra o endereço ou, sem número ou rua, a região do CEP. Endereço não encontrado ou longe fica só na lista.
- A localização roda no navegador porque as cotas são por IP, e o da Vercel é dividido com outros sites.
- Sem WebGL, só a lista. Com "reduzir movimento", o globo não gira e o voo é direto.
- Mapa: MapLibre com o OpenFreeMap, grátis e sem chave, claro ou escuro conforme o tema.

## Privacidade

- MEI e empresário individual ficam de fora: a razão social traz o nome da pessoa, e o telefone
  costuma ser pessoal.
- Sócios e e-mails não são usados, e nada é gravado no banco.
- A localização do dono não é gravada. O Nominatim recebe o ponto arredondado (cerca de 1 km), e o nosso servidor, só a cidade.
- As APIs recebem só a UF, o município, o CNAE e o endereço das empresas encontradas.

## API

`POST /api/suppliers` com `{ categoria, cidade? }`: `200 { fornecedores }`, com a lista vazia se não achar; `400` categoria
desconhecida; `401` sem login de restaurante; `500` se a Receita ou o IBGE falhar.

## Limites conhecidos

- O telefone é o do registro da empresa e pode estar desatualizado. A tela avisa.
- Minha Receita, Esri sem chave (TD-29), AwesomeAPI, Nominatim e OpenFreeMap são gratuitos e sem garantia. Sem a primeira, a busca para; sem as outras,
  faltam os pinos ou o mapa.
- Não busca em cidades vizinhas.

## Arquivos

| Arquivo | Papel |
| :--- | :--- |
| `src/app/api/suppliers/route.ts` | Rota e cache |
| `src/features/suppliers/lib/buscarNaReceita.ts` | Consulta às APIs e filtros |
| `src/features/suppliers/lib/localizacao.ts` | No navegador: cidade do dono, posição do CEP e distância |
| `src/features/suppliers/lib/centroDaCidade.ts` | Centro da cidade do cadastro |
| `src/features/suppliers/lib/cnaes.ts` | CNAEs por categoria |
| `src/features/suppliers/components/` | Mapa, lista e convite |
