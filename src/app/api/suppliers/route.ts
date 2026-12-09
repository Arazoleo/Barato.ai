import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { buscarNaReceita, type FornecedorNoMapa } from "@/features/suppliers/lib/buscarNaReceita";
import { centroDaCidade, localizarCep } from "@/features/suppliers/lib/localizar";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";
import { categoriaSchema } from "@/features/onboarding/lib/onboardingSchema";
import { semConta } from "@/features/orders/lib/acaoDoPedido";

const MAXIMO = 20;
/** A lista de CNPJs vai na URL da consulta ao banco, que tem limite de tamanho. */
const CONFERIDOS = 80;

// O "v2" descarta resultados guardados antes de existir o CEP.
const buscarComCache = unstable_cache(buscarNaReceita, ["fornecedores-receita-v2"], { revalidate: 24 * 60 * 60 });

const corpoSchema = z.object({ categoria: categoriaSchema });

/** Atacadistas da cidade do restaurante que não estão no Barato.ai. Só lista: o bot não escreve para eles. */
export async function POST(request: Request) {
  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) {
    return NextResponse.json({ error: "Escolha uma categoria." }, { status: 400 });
  }
  try {
    const restaurante = await buscarRestaurante();
    if (!restaurante) {
      return semConta();
    }
    const { municipio, uf } = restaurante;
    const [centro, todos] = await Promise.all([
      centroDaCidade(municipio, uf),
      buscarComCache(municipio, uf, corpo.data.categoria),
    ]);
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
    const novos = encontrados.filter(({ cnpj }) => !conhecidos.has(maskCnpj(cnpj))).slice(0, MAXIMO);
    const fornecedores: FornecedorNoMapa[] = await Promise.all(
      novos.map(async ({ cep, ...dados }) => ({ ...dados, posicao: await localizarCep(cep, centro) })),
    );
    return NextResponse.json({ fornecedores });
  } catch (error) {
    console.error("[fornecedores] falha na busca", error);
    return NextResponse.json({ error: "Falha ao buscar fornecedores. Tente de novo em instantes." }, { status: 500 });
  }
}
