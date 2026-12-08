# Busca de novos fornecedores

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/pedido-inteligente` |
| sql_path | não se aplica |
| Status | aprovado |

## Objetivo

Na página do pedido, o dono encontra atacadistas da categoria na cidade dele que ainda não
estão no Barato.ai e escolhe quem convidar.

## Decisões do RN (06/12/2026)

- **Fonte:** dados abertos de CNPJ da Receita Federal, pela API pública Minha Receita. Não há
  raspagem de sites, que quebra fácil e viola os termos do Google.
- **O bot não escreve para os fornecedores encontrados.** O convite sai do telefone do dono, um a
  um. Disparo para desconhecidos está fora do MVP (`README.md`) e pode bloquear o número.

## Fluxo

```
/pedidos/{token} → "Buscar na minha cidade" → POST /api/pedidos/{token}/fornecedores
  → cidade do restaurante → código do município (IBGE)
  → empresas com o CNAE da categoria no município (Minha Receita)
  → tira inativas, sem telefone, já cadastradas e empresários individuais
o dono liga, abre o próprio WhatsApp com o convite escrito ou copia o convite
```

Quem aceita se cadastra pelo onboarding e recebe os **próximos** pedidos.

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

- São lidas até 200 empresas e mostradas até 20, com celular primeiro.
- A Receita guarda celulares antigos com 8 dígitos. Números que começam com 6 a 9 recebem o
  nono dígito e o botão do WhatsApp. Os outros são fixos: só "Ligar".
- O convite diz a cidade, a categoria e o endereço do site. Não leva o nome do restaurante, os
  itens, os preços nem o link do pedido.
- O resultado fica em cache por 24 horas, por cidade e categoria.
- Só funciona em pedido aberto.

## Privacidade

- MEI e empresário individual ficam de fora: a razão social traz o nome da pessoa, e o telefone
  costuma ser pessoal.
- Sócios e e-mails não são usados, e nada é gravado no banco.
- As APIs recebem só a UF, o município e o CNAE.

## API

`POST /api/pedidos/{token}/fornecedores`: `200 { fornecedores, municipio }`, com a lista vazia se não achar; `404` se o
pedido não existe ou não está aberto; `500` se uma das fontes falhar.

## Limites conhecidos

- O telefone é o do registro da empresa e pode estar desatualizado. A tela avisa.
- A Minha Receita é um serviço gratuito e sem garantia. Se sair do ar, só a busca para.
- Não busca em cidades vizinhas.

## Arquivos

| Arquivo | Papel |
| :--- | :--- |
| `src/app/api/pedidos/[token]/fornecedores/route.ts` | Rota e cache |
| `src/features/fornecedores/lib/buscarNaReceita.ts` | Consulta às APIs e filtros |
| `src/features/fornecedores/lib/cnaes.ts` | CNAEs por categoria |
| `src/features/fornecedores/components/NovosFornecedores.tsx` | Lista e convite |
