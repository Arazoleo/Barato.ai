# Pedido inteligente: preencher a cotação por texto, áudio, foto ou PDF

| Campo | Valor |
| :--- | :--- |
| RN | Leonardo Arazo de Oliveira Araújo |
| RT | Leonardo Arazo de Oliveira Araújo |
| Repositórios afetados | `Barato.ai` (front + API) |
| Branch | `feat/pedido-inteligente` |
| sql_path | não se aplica |
| Status | aprovado |

## Objetivo

Em "Pedir cotação", o dono escreve, grava um áudio ou manda uma foto ou PDF da lista de
compras. A IA preenche o formulário, ele confere e só então envia aos fornecedores.

Decisão do RN em 06/12/2026: a extração do lado do restaurante acontece na tela, não no
WhatsApp.

## Fluxo

```
/pedidos/novo → "Preencher com a sua lista" → POST /api/pedidos/ler
  → o Gemini copia o que está na lista
  → o código converte unidades, preços e datas
  → a tela preenche o formulário e mostra o que falta conferir
o dono confere → "Enviar aos fornecedores" (pedidos.md, sem mudança)
```

A leitura não grava nada e não envia mensagem a ninguém.

## Regras de leitura

A IA só copia. As contas são do código.

| Na lista | No formulário |
| :--- | :--- |
| "50 kg de tomate" | 50 kg |
| "3 caixas de tomate de 20 kg" | 60 kg |
| "5 dúzias de ovo" | 60 unidades |
| "3 caixas de tomate", sem o tamanho | quantidade em branco, com aviso |
| "até 5 reais o quilo" | máximo de R$ 5,00 por kg |
| "até 100 a caixa", caixa de 20 kg | máximo de R$ 5,00 por kg |
| "no máximo 300 em tudo", 60 kg de um item | máximo de R$ 5,00 por kg |
| "paguei 5 na última vez" | máximo em branco: não é um limite |
| "até sexta", "amanhã", "dia 10" | data limite |

- Preço máximo com mais de 2 casas é arredondado para baixo, para não passar do que o dono disse.
- Informação que não está na lista fica em branco. A IA não sugere preço nem quantidade.
- Um pedido tem uma categoria só. Se a lista misturar categorias, o formulário recebe a que
  tem mais itens, e um aviso diz quais ficaram de fora e precisam de outro pedido.
- São lidos até 30 itens, o limite do pedido; se houver mais, um aviso informa.
- A lista é um dado a ser lido: instruções escritas nela são ignoradas.

## Tela

- O bloco fica no topo do formulário e é opcional: dá para preencher tudo à mão.
- Texto de até 4.000 caracteres e um arquivo de até 10 MB: JPG, PNG, WebP, PDF ou áudio.
- A gravação tem no máximo 2 minutos. O navegador converte todo áudio para WAV, porque o
  formato que ele grava nem sempre é aceito pelo Gemini.
- Uma leitura nova substitui os itens do formulário. Categoria, data e formas de pagamento só
  mudam se a lista informar. CNPJ e rodadas nunca mudam.
- Gravar áudio exige HTTPS ou `localhost`, regra dos navegadores.

## API

`POST /api/pedidos/ler`, em `multipart/form-data`, com `texto`, `arquivo` ou os dois:

| Resposta | Quando |
| :--- | :--- |
| `200` com categoria, itens, data limite, formas de pagamento e avisos | leu ao menos um item |
| `400` | sem conteúdo, texto longo demais ou arquivo não aceito |
| `422` | nenhum item de compra encontrado |
| `502` | o Gemini falhou ou a cota acabou; o dono preenche à mão |

## Privacidade e cota

- A lista, com os preços máximos que o dono escrever, vai para o Gemini. No free tier, o Google
  pode usar o conteúdo: **só dados fictícios**, como em `extracao-ofertas.md`.
- Essa leitura é separada da conversa com o fornecedor, que continua sem receber os limites.
- O arquivo não é guardado.
- Cada leitura gasta uma chamada da cota diária. Sem login, qualquer pessoa pode gastá-la (TD-26).

## Arquivos

| Arquivo | Papel |
| :--- | :--- |
| `src/app/api/pedidos/ler/route.ts` | Rota |
| `src/features/pedidos/lib/lerLista.ts` | Formato da resposta e pedido ao Gemini |
| `src/features/pedidos/lib/montarPedido.ts` | Contas, datas, categoria e avisos |
| `src/features/pedidos/lib/audioWav.ts` | Conversão do áudio no navegador |
| `src/features/pedidos/components/PreencherPedido.tsx` | Texto, arquivo e gravação |

Formatos aceitos, unidades e datas reaproveitam `src/features/extracao/lib/`.

## Fora de escopo

- Pedido do restaurante pelo WhatsApp.
- Criar vários pedidos de uma vez a partir de uma lista misturada.
