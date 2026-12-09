import { NextResponse } from "next/server";
import { z } from "zod";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { amostrasDePreco } from "@/features/prices/lib/buscarAmostras";
import { faixaDePreco } from "@/features/prices/lib/precoJusto";

const consultaSchema = z.object({
  produto: z.string().trim().min(2).max(80),
  unidade: z.enum(["kg", "l", "un"]),
});

/** Faixa do que os fornecedores cobraram pelo produto, já entregue. `faixa` nula quando há pouca informação. */
export async function GET(request: Request) {
  const consulta = consultaSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!consulta.success) {
    return NextResponse.json({ error: "Informe o produto e a unidade." }, { status: 400 });
  }
  try {
    if (!(await buscarRestaurante())) {
      return semConta();
    }
    const faixa = faixaDePreco(await amostrasDePreco(), consulta.data.produto, consulta.data.unidade);
    return NextResponse.json({ faixa });
  } catch (error) {
    console.error("[precos] falha ao buscar a faixa", error);
    return NextResponse.json({ error: "Falha ao buscar os preços." }, { status: 500 });
  }
}
