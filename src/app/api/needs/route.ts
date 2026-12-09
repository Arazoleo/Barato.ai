import { NextResponse } from "next/server";
import { z } from "zod";
import { diaEmSaoPaulo } from "@/lib/datas";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { MAX_TEXTO_NECESSIDADE, montarNecessidades } from "@/features/demand/lib/necessidades";
import { buscarMinhasNecessidades, gravarNecessidades } from "@/features/demand/lib/necessidadesDoRestaurante";
import { erro } from "@/features/demand/lib/respostas";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { lerLista } from "@/features/orders/lib/lerLista";

const corpoSchema = z.object({ texto: z.string().trim().min(2).max(MAX_TEXTO_NECESSIDADE) });

/** O que o restaurante anotou, as propostas que recebeu e se aceita recebê-las. */
export async function GET() {
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    return NextResponse.json(await buscarMinhasNecessidades(restaurante.id));
  } catch (error) {
    console.error("[radar] falha ao ler as necessidades", error);
    return erro("Falha ao carregar. Tente de novo.", 500);
  }
}

/** A IA lê o que o dono escreveu e grava como necessidades. */
export async function POST(request: Request) {
  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return erro(`Escreva o que vai precisar, em até ${MAX_TEXTO_NECESSIDADE} caracteres.`, 400);
  }
  const restaurante = await buscarRestaurante().catch(() => null);
  if (!restaurante) {
    return semConta();
  }
  let novas;
  try {
    const hoje = diaEmSaoPaulo();
    novas = montarNecessidades(await lerLista({ texto: corpo.data.texto, midia: null }, hoje), hoje);
  } catch (error) {
    console.error("[radar] falha ao ler as necessidades com a IA", error);
    return erro("Não consegui ler agora. Tente de novo em instantes.", 502);
  }
  if (novas.length === 0) {
    return erro("Não encontrei produtos nessa mensagem. Diga o que e quanto vai precisar.", 422);
  }
  try {
    return NextResponse.json({ anotadas: await gravarNecessidades(restaurante.id, novas) }, { status: 201 });
  } catch (error) {
    console.error("[radar] falha ao gravar as necessidades", error);
    return erro("Falha ao salvar. Tente de novo.", 500);
  }
}
