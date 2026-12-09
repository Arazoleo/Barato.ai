import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { buscarNaReceita } from "@/features/suppliers/lib/buscarNaReceita";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";
import { categoriaSchema } from "@/features/onboarding/lib/onboardingSchema";
import { semConta } from "@/features/orders/lib/acaoDoPedido";

/** A tela mostra 20: com a localização do dono, os mais próximos destes. */
const MAXIMO = 40;
/** A lista de CNPJs vai na URL da consulta ao banco, que tem limite de tamanho. */
const CONFERIDOS = 80;

// O "v3" descarta resultados guardados antes de existir a rua.
const buscarComCache = unstable_cache(buscarNaReceita, ["fornecedores-receita-v3"], { revalidate: 24 * 60 * 60 });

const corpoSchema = z.object({
  categoria: categoriaSchema,
  /** Cidade onde o dono está. Sem ela, vale a do cadastro. */
  cidade: z.object({ municipio: z.string().trim().min(2).max(60), uf: z.string().regex(/^[A-Z]{2}$/) }).optional(),
});

/** Atacadistas da cidade que não estão no Barato.ai. Só lista: o bot não escreve para eles. */
export async function POST(request: Request) {
  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return NextResponse.json({ error: "Confira a categoria e a cidade." }, { status: 400 });
  }
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    const { municipio, uf } = corpo.data.cidade ?? restaurante;
    const todos = await buscarComCache(municipio, uf, corpo.data.categoria);
    const encontrados = todos.slice(0, CONFERIDOS);

    // O banco pode ter o CNPJ com ou sem máscara (TD-10).
    const cadastrados = await getSupabaseServer()
      .from("suppliers")
      .select("cnpj")
      .in("cnpj", encontrados.flatMap(({ cnpj }) => [cnpj, maskCnpj(cnpj)]));
    if (cadastrados.error) {
      throw cadastrados.error;
    }
    const conhecidos = new Set(cadastrados.data.map(({ cnpj }) => maskCnpj(cnpj as string)));
    const fornecedores = encontrados.filter(({ cnpj }) => !conhecidos.has(maskCnpj(cnpj))).slice(0, MAXIMO);
    return NextResponse.json({ fornecedores });
  } catch (error) {
    console.error("[fornecedores] falha na busca", error);
    return NextResponse.json({ error: "Falha ao buscar fornecedores. Tente de novo em instantes." }, { status: 500 });
  }
}
