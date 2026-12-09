import { NextResponse } from "next/server";
import { z } from "zod";
import { diaEmSaoPaulo } from "@/lib/datas";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { montarConexao } from "@/features/demand/lib/conexaoDireta";
import { buscarNecessidadesAtivas, buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { erro } from "@/features/demand/lib/respostas";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { amostrasDePreco } from "@/features/prices/lib/buscarAmostras";
import { faixaDePreco } from "@/features/prices/lib/precoJusto";

/** Rascunho da conexão direta com o fornecedor da proposta (`radar-demanda.md`). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) {
    return erro("Proposta não encontrada.", 404);
  }
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    const proposta = await buscarPropostaDoRestaurante(id.data, restaurante.id);
    if (!proposta) {
      return erro("Proposta não encontrada.", 404);
    }
    const [necessidades, amostras] = await Promise.all([buscarNecessidadesAtivas(restaurante.id), amostrasDePreco()]);
    return NextResponse.json(
      montarConexao(proposta, necessidades, (produto, unidade) => faixaDePreco(amostras, produto, unidade), diaEmSaoPaulo()),
    );
  } catch (error) {
    console.error("[radar] falha ao montar a conexão direta", error);
    return erro("Falha ao abrir a conexão. Tente de novo.", 500);
  }
}
