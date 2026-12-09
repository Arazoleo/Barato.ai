import type { Metadata } from "next";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { ExplorarFornecedores } from "@/features/suppliers/components/ExplorarFornecedores";
import { centroDaCidade } from "@/features/suppliers/lib/centroDaCidade";
import { categoriaSchema } from "@/features/onboarding/lib/onboardingSchema";

export const metadata: Metadata = { title: "Fornecedores no mapa | Grupo Barato.ai" };

interface FornecedoresPageProps {
  searchParams: Promise<{ categoria?: string | string[] }>;
}

export default async function FornecedoresPage({ searchParams }: FornecedoresPageProps) {
  const pedida = categoriaSchema.safeParse((await searchParams).categoria);
  const categoria = pedida.success ? pedida.data : "hortifruti";
  const { municipio, uf } = await exigirRestaurante(`/suppliers?categoria=${categoria}`);
  return (
    <ExplorarFornecedores municipio={municipio} uf={uf} centro={await centroDaCidade(municipio, uf)} categoriaInicial={categoria} />
  );
}
