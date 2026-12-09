import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";
import { pedidoSchema } from "@/features/orders/lib/pedidoSchema";

export async function POST(request: Request) {
  const parsed = pedidoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  let requestId: string;
  let token: string;
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    const criado = await getSupabaseServer()
      .rpc("create_purchase_request", { p_restaurant_id: restaurante.id, p_pedido: parsed.data })
      .single<{ request_id: string; access_token: string }>();
    if (criado.error) {
      throw criado.error;
    }
    requestId = criado.data.request_id;
    token = criado.data.access_token;
  } catch (error) {
    console.error("[pedidos] falha ao criar o pedido", error);
    return NextResponse.json({ error: "Falha ao criar o pedido." }, { status: 500 });
  }

  // O pedido já existe: se o envio falhar, a tela oferece tentar de novo.
  try {
    await enviarCotacoes(requestId);
  } catch (error) {
    console.error(`[pedidos] falha ao enviar as cotações do pedido ${requestId}`, error);
  }
  return NextResponse.json({ token }, { status: 201 });
}
