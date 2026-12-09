import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";
import { enviarCotacoes } from "@/features/pedidos/lib/enviarCotacoes";
import { pedidoSchema } from "@/features/pedidos/lib/pedidoSchema";

export async function POST(request: Request) {
  const parsed = pedidoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { cnpj, ...pedido } = parsed.data;

  let requestId: string;
  let token: string;
  try {
    const supabase = getSupabaseServer();

    // O banco pode ter o CNPJ com ou sem máscara (TD-10).
    const comMascara = maskCnpj(cnpj);
    const restaurante = await supabase
      .from("restaurants")
      .select("id")
      .in("cnpj", [comMascara, comMascara.replace(/\W/g, "")])
      .limit(1)
      .maybeSingle();
    if (restaurante.error) {
      throw restaurante.error;
    }
    if (!restaurante.data) {
      return NextResponse.json(
        { error: "CNPJ não encontrado. Cadastre o restaurante antes de pedir cotações." },
        { status: 404 },
      );
    }

    const criado = await supabase
      .rpc("create_purchase_request", { p_restaurant_id: restaurante.data.id, p_pedido: pedido })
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
