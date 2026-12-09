import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { semConta } from "@/features/orders/lib/acaoDoPedido";
import { buscarPropostaDoRestaurante } from "@/features/demand/lib/necessidadesDoRestaurante";
import { aceitarConvite } from "@/features/invites/lib/convite";
import { criarPedidoDireto } from "@/features/orders/lib/criarPedidoDireto";
import { enviarCotacoes } from "@/features/orders/lib/enviarCotacoes";
import { pedidoSchema } from "@/features/orders/lib/pedidoSchema";

/**
 * Conexão direta: manda a cotação só para quem fez a proposta, com a regra do convite. Devolve a cotação dele, para a
 * tela abrir a conversa.
 */
async function cotarSoCom(requestId: string, supplierId: string): Promise<string | null> {
  const resultado = await aceitarConvite(requestId, supplierId);
  if (resultado !== "enviada") {
    console.error(`[pedidos] cotação do pedido ${requestId} não saiu para o fornecedor da proposta: ${resultado}`);
  }
  const quote = await getSupabaseServer()
    .from("quotes")
    .select("id")
    .eq("request_id", requestId)
    .eq("supplier_id", supplierId)
    .maybeSingle<{ id: string }>();
  return quote.data?.id ?? null;
}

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
  // Fornecedor da proposta do radar: o pedido vai só para ele.
  let exclusivo: string | null = null;
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    if (origem.data.propostaId) {
      const proposta = await buscarPropostaDoRestaurante(origem.data.propostaId, restaurante.id);
      if (!proposta) {
        return NextResponse.json({ error: "Proposta não encontrada." }, { status: 404 });
      }
      exclusivo = proposta.supplierId;
    }
    if (exclusivo) {
      // Sem os fornecedores da região: só o da proposta entra, em `cotarSoCom`.
      ({ requestId, token } = await criarPedidoDireto(restaurante.id, parsed.data));
    } else {
      const criado = await getSupabaseServer()
        .rpc("create_purchase_request", { p_restaurant_id: restaurante.id, p_pedido: parsed.data })
        .single<{ request_id: string; access_token: string }>();
      if (criado.error) {
        throw criado.error;
      }
      requestId = criado.data.request_id;
      token = criado.data.access_token;
    }
  } catch (error) {
    console.error("[pedidos] falha ao criar o pedido", error);
    return NextResponse.json({ error: "Falha ao criar o pedido." }, { status: 500 });
  }

  // O pedido já existe: se o envio falhar, a tela oferece tentar de novo.
  // Na conexão direta, a tela abre a conversa com o fornecedor (`quoteId`).
  let quoteId: string | null = null;
  try {
    if (exclusivo) {
      quoteId = await cotarSoCom(requestId, exclusivo);
    } else {
      await enviarCotacoes(requestId);
    }
  } catch (error) {
    console.error(`[pedidos] falha ao enviar as cotações do pedido ${requestId}`, error);
  }
  return NextResponse.json(quoteId ? { token, quoteId } : { token }, { status: 201 });
}
