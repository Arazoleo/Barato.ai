import type { Metadata } from "next";
import { exigirConta } from "@/features/account/lib/sessao";
import { PainelFornecedor } from "@/features/dashboard/components/PainelFornecedor";
import { PainelRestaurante } from "@/features/dashboard/components/PainelRestaurante";
import { buscarCotacoesRecebidas } from "@/features/dashboard/lib/buscarCotacoesRecebidas";
import { carregarPedidos } from "@/features/orders/lib/buscarPedido";

export const metadata: Metadata = { title: "Painel | Grupo Barato.ai" };

export default async function PainelPage({ searchParams }: { searchParams: Promise<{ filtro?: string | string[] }> }) {
  const conta = await exigirConta("/dashboard");
  if (conta.tipo === "fornecedor") {
    return <PainelFornecedor nome={conta.nome} cotacoes={await buscarCotacoesRecebidas(conta.id)} />;
  }
  const { filtro } = await searchParams;
  return (
    <PainelRestaurante nome={conta.nome} pedidos={await carregarPedidos("restaurant_id", conta.id)} filtro={filtro} />
  );
}
