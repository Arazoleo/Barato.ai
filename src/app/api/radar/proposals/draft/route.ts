import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarFornecedor } from "@/features/account/lib/sessao";
import { rascunharProposta } from "@/features/demand/lib/propostas";
import { erro, semFornecedor } from "@/features/demand/lib/respostas";

const corpoSchema = z.object({ restaurantId: z.uuid() });

/** Rascunho da proposta, escrito pela IA, para o fornecedor editar. */
export async function POST(request: Request) {
  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return erro("Restaurante inválido.", 400);
  }
  try {
    const fornecedor = await buscarFornecedor();
    if (!fornecedor) {
      return semFornecedor();
    }
    const { data, error } = await getSupabaseServer()
      .from("suppliers")
      .select("categorias")
      .eq("id", fornecedor.id)
      .single();
    if (error) {
      throw error;
    }
    const mensagem = await rascunharProposta({ nome: fornecedor.nome, categorias: data.categorias as string[] }, corpo.data.restaurantId);
    return mensagem ? NextResponse.json({ mensagem }) : erro("Este restaurante não está recebendo propostas agora.", 404);
  } catch (error) {
    console.error("[radar] falha no rascunho", error);
    return erro("Falha ao escrever o rascunho.", 500);
  }
}
