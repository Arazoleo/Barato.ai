import type { Metadata } from "next";
import { exigirRestaurante } from "@/features/account/lib/sessao";
import { ExplorarFornecedores } from "@/features/suppliers/components/ExplorarFornecedores";
import { centroDaCidade } from "@/features/suppliers/lib/centroDaCidade";
import { buscarPedidosAbertos } from "@/features/suppliers/lib/rede";

export const metadata: Metadata = { title: "Fornecedores no mapa | Grupo Barato.ai" };

interface FornecedoresPageProps {
  searchParams: Promise<{ pedido?: string | string[] }>;
}

export default async function FornecedoresPage({ searchParams }: FornecedoresPageProps) {
  const { pedido: token } = await searchParams;
  const { id, municipio, uf } = await exigirRestaurante(
    typeof token === "string" ? `/suppliers?pedido=${encodeURIComponent(token)}` : "/suppliers",
  );
  const [centro, pedidos] = await Promise.all([centroDaCidade(municipio, uf), buscarPedidosAbertos(id)]);
  return (
    <ExplorarFornecedores
      municipio={municipio}
      uf={uf}
      centro={centro}
      pedidos={pedidos}
      pedidoInicial={pedidos.find((pedido) => pedido.token === token) ?? null}
    />
  );
}
