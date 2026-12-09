import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { aceitarConvite } from "@/features/invites/lib/convite";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";
import { pedidoSchema } from "@/features/orders/lib/pedidoSchema";

/** Proposta do radar que virou este pedido (`radar-demanda.md`). */
const origemSchema = z.object({ propostaId: z.uuid().optional() });

export async function POST(request: Request) {
  const corpo: unknown = await request.json().catch(() => null);
  const parsed = pedidoSchema.safeParse(corpo);
  const origem = origemSchema.safeParse(corpo ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  if (!origem.success) {
    return NextResponse.json({ error: "Proposta inválida." }, { status: 400 });
  }

  let requestId: string;
  let token: string;
  let restaurantId: string;
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    restaurantId = restaurante.id;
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
  // O fornecedor da proposta entra no pedido mesmo fora da busca por região, como no convite.
  const { propostaId } = origem.data;
  if (propostaId) {
    try {
      const proposta = await buscarPropostaDoRestaurante(propostaId, restaurantId);
      if (proposta) {
        await aceitarConvite(requestId, proposta.supplierId);
      }
    } catch (error) {
      console.error(`[pedidos] falha ao incluir o fornecedor da proposta no pedido ${requestId}`, error);
    }
  }
  return NextResponse.json({ token }, { status: 201 });
}
