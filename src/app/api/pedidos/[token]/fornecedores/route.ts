import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarNaReceita, type NovosFornecedoresResposta } from "@/features/fornecedores/lib/buscarNaReceita";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";
import { acaoDoPedido } from "@/features/pedidos/lib/acaoDoPedido";

const MAXIMO = 20;
/** A lista de CNPJs vai na URL da consulta ao banco, que tem limite de tamanho. */
const CONFERIDOS = 80;

const buscarComCache = unstable_cache(buscarNaReceita, ["fornecedores-receita"], { revalidate: 24 * 60 * 60 });

/** Só lista: o convite sai do telefone do dono, nunca do bot. */
export const POST = acaoDoPedido({
  nome: "buscar fornecedores",
  executar: async ({ id }) => {
    const supabase = getSupabaseServer();
    const pedido = await supabase
      .from("purchase_requests")
      .select("categoria, restaurants(municipio, uf)")
      .eq("id", id)
      .single<{ categoria: string; restaurants: { municipio: string; uf: string } }>();
    if (pedido.error) {
      throw pedido.error;
    }
    const { categoria, restaurants } = pedido.data;
    const encontrados = (await buscarComCache(restaurants.municipio, restaurants.uf, categoria)).slice(0, CONFERIDOS);

    // O banco pode ter o CNPJ com ou sem máscara (TD-10).
    const cadastrados = await supabase
      .from("suppliers")
      .select("cnpj")
      .in("cnpj", encontrados.flatMap(({ cnpj }) => [cnpj, maskCnpj(cnpj)]));
    if (cadastrados.error) {
      throw cadastrados.error;
    }
    const conhecidos = new Set(cadastrados.data.map(({ cnpj }) => maskCnpj(cnpj as string)));
    const fornecedores = encontrados.filter(({ cnpj }) => !conhecidos.has(maskCnpj(cnpj))).slice(0, MAXIMO);
    return NextResponse.json({ fornecedores, municipio: restaurants.municipio } satisfies NovosFornecedoresResposta);
  },
});
