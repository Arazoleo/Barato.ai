# Convite de fornecedor para um pedido aberto

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/convite-no-pedido` |
| sql_path | não se aplica |
| Status | aprovado |

## Objetivo

Ligar a busca de fornecedores ao pedido. Antes, quem aceitava o convite só recebia os próximos pedidos; agora entra
no pedido que está aberto e recebe a cotação na hora.

## Fluxo

```
pedido aberto → "Procurar no mapa" → "Convidar" ou "Copiar convite" → o dono manda o link pelo WhatsApp dele
/invite/{token} → o fornecedor entra ou se cadastra → "Receber a cotação no WhatsApp"
  → POST /api/invites/{token} → cria a cotação e o agente manda a mensagem
  → o fornecedor aparece no pedido ao vivo, e a oferta dele concorre no ranking
```

## Regras

1. **O bot só escreve para quem aceitou.** O convite sai do WhatsApp do dono, como em `busca-fornecedores.md`.
2. Categoria, estado e canal do cadastro não filtram aqui: o dono convidou e o fornecedor aceitou receber no WhatsApp.
3. O convite vale enquanto o pedido estiver aberto e a data de entrega não tiver passado. Qualquer fornecedor com o
   link pode aceitar.
4. A página mostra só a categoria, a cidade e a UF. Os itens vão na cotação; o nome do restaurante, só para o vencedor.
5. O link usa o `access_token` do pedido. Ele não dá acesso ao pedido, que exige a conta do dono (`conta.md`).
6. Telefone que está em mais de um cadastro é recusado com aviso: o agente não reconheceria a resposta
   (`whatsapp-integracao.md`).
7. Aceitar de novo não repete a mensagem. Se o envio falhou, tenta outra vez, só para esse fornecedor.

## Telas

- **Pedido aberto:** "Procurar no mapa" abre a busca já ligada ao pedido. O convite sai do mapa, para a busca
  continuar sendo o caminho para achar fornecedores novos (decisão de Leonardo em 09/12/2026).
- **`/suppliers`:** o dono escolhe um pedido aberto ou "Próximos pedidos". Com um pedido, a categoria é a dele e o
  convite leva ao pedido.
- **Novo pedido:** mostra quantos fornecedores cadastrados recebem a cotação na categoria escolhida.
- **Fim do cadastro:** quem veio do convite tem o botão para voltar a ele.

## API

`POST /api/invites/{token}`: `200`; `401` sem login de fornecedor; `404` convite que não vale mais; `409` telefone em
mais de um cadastro; `502` cotação criada, mas o WhatsApp não enviou; `500` falha ao gravar.

## Arquivos

| Arquivo | Papel |
| :--- | :--- |
| `src/features/invites/lib/convite.ts` | Busca e aceite do convite |
| `src/features/invites/lib/texto.ts` | Endereço e texto do convite |
| `src/features/invites/components/AceitarConvite.tsx` | Botão do fornecedor |
| `src/features/suppliers/lib/rede.ts` | Pedidos abertos e quantos fornecedores recebem |
