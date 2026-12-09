import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { semConta } from "@/features/orders/lib/acaoDoPedido";

const preferenciaSchema = z.object({
  notificarEmail: z.boolean({ error: "Informe se deseja receber avisos por e-mail." }),
});

export async function PATCH(request: Request) {
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }

    const parsed = preferenciaSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { error } = await getSupabaseServer()
      .from("restaurants")
      .update({ notificar_email: parsed.data.notificarEmail })
      .eq("id", restaurante.id);
    if (error) {
      throw error;
    }

    return NextResponse.json({ notificarEmail: parsed.data.notificarEmail });
  } catch (error) {
    console.error("[notificacoes] falha ao atualizar preferência de e-mail", error);
    return NextResponse.json({ error: "Falha ao salvar a preferência." }, { status: 500 });
  }
}
