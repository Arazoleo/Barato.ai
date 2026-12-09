import { NextResponse } from "next/server";
import { diaEmSaoPaulo } from "@/lib/datas";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { MIMES_ACEITOS, mimeBase, TAMANHO_MAXIMO, type Midia } from "@/features/extraction/lib/lerOferta";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { lerLista } from "@/features/orders/lib/lerLista";
import { MAX_TEXTO_LISTA } from "@/features/orders/lib/limites";
import { montarPedido } from "@/features/orders/lib/montarPedido";

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Lê a lista de compras do dono. Não grava nada: ele confere antes de enviar o pedido. */
export async function POST(request: Request) {
  if (!(await buscarRestaurante())) {
    return semConta();
  }
  const dados = await request.formData().catch(() => null);
  const campoTexto = dados?.get("texto");
  const texto = typeof campoTexto === "string" ? campoTexto.trim() : "";
  const campoArquivo = dados?.get("arquivo");
  const arquivo = campoArquivo instanceof File && campoArquivo.size > 0 ? campoArquivo : null;

  if (!texto && !arquivo) {
    return erro("Escreva a lista, grave um áudio ou anexe um arquivo.", 400);
  }
  if (texto.length > MAX_TEXTO_LISTA) {
    return erro(`Use até ${MAX_TEXTO_LISTA} caracteres.`, 400);
  }
  if (arquivo && (!MIMES_ACEITOS.has(mimeBase(arquivo.type)) || arquivo.size > TAMANHO_MAXIMO)) {
    return erro("Envie uma foto (JPG, PNG ou WebP), um PDF ou um áudio de até 10 MB.", 400);
  }

  try {
    const midia: Midia | null = arquivo && {
      buffer: Buffer.from(await arquivo.arrayBuffer()),
      mimetype: arquivo.type,
    };
    const hoje = diaEmSaoPaulo();
    const pedido = montarPedido(await lerLista({ texto, midia }, hoje), hoje);
    return pedido ? NextResponse.json(pedido) : erro("Não encontrei itens para comprar nessa lista.", 422);
  } catch (error) {
    console.error("[pedidos] falha ao ler a lista", error);
    return erro("Não consegui ler a lista agora. Tente de novo ou preencha à mão.", 502);
  }
}
