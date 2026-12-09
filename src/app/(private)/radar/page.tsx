import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { exigirConta } from "@/features/account/lib/sessao";
import { RadarDemanda } from "@/features/demand/components/RadarDemanda";
import { buscarRadar } from "@/features/demand/lib/buscarRadar";
import { centroDaCidade } from "@/features/suppliers/lib/centroDaCidade";

export const metadata: Metadata = { title: "Radar de demanda | Grupo Barato.ai" };

export default async function RadarPage() {
  const conta = await exigirConta("/radar");
  if (conta.tipo !== "fornecedor") {
    redirect("/dashboard");
  }
  const [radar, centro] = await Promise.all([buscarRadar(conta), centroDaCidade(conta.municipio, conta.uf)]);
  return <RadarDemanda nome={conta.nome} municipio={conta.municipio} uf={conta.uf} centro={centro} radar={radar} />;
}
