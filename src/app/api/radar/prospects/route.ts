import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buscarFornecedor } from "@/features/account/lib/sessao";
import { erro, semFornecedor } from "@/features/demand/lib/respostas";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";
import { buscarEmpresas } from "@/features/suppliers/lib/buscarNaReceita";
import { CNAES_RESTAURANTES } from "@/features/suppliers/lib/cnaes";

const MAXIMO = 30;
const CONFERIDOS = 80;

const buscarComCache = unstable_cache(
  (municipio: string, uf: string) => buscarEmpresas(municipio, uf, CNAES_RESTAURANTES),
  ["restaurantes-receita-v1"],
  { revalidate: 24 * 60 * 60 },
);

/** Restaurantes da cidade do fornecedor que não estão no Barato.ai. Só lista: o bot não escreve para eles. */
export async function GET() {
  try {
    const fornecedor = await buscarFornecedor();
    if (!fornecedor) {
      return semFornecedor();
    }
    const encontrados = (await buscarComCache(fornecedor.municipio, fornecedor.uf)).slice(0, CONFERIDOS);
    // O banco pode ter o CNPJ com ou sem máscara (TD-10).
    const cadastrados = await getSupabaseServer()
      .from("restaurants")
      .select("cnpj")
      .in("cnpj", encontrados.flatMap(({ cnpj }) => [cnpj, maskCnpj(cnpj)]));
    if (cadastrados.error) {
      throw cadastrados.error;
    }
    const conhecidos = new Set(cadastrados.data.map(({ cnpj }) => maskCnpj(cnpj as string)));
    const restaurantes = encontrados.filter(({ cnpj }) => !conhecidos.has(maskCnpj(cnpj))).slice(0, MAXIMO);
    return NextResponse.json({ restaurantes, cidade: { municipio: fornecedor.municipio, uf: fornecedor.uf } });
  } catch (error) {
    console.error("[radar] falha ao buscar restaurantes na Receita", error);
    return erro("Falha ao buscar os restaurantes da cidade.", 500);
  }
}
