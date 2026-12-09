import { NextResponse } from "next/server";
import { buscarFornecedor } from "@/features/account/lib/sessao";
import { analisarDemanda } from "@/features/demand/lib/analisarDemanda";
import { buscarRadar } from "@/features/demand/lib/buscarRadar";
import { erro, semFornecedor } from "@/features/demand/lib/respostas";

/** Observações sobre a demanda da região: da IA ou, se ela falhar, do código. */
export async function GET() {
  try {
    const fornecedor = await buscarFornecedor();
    if (!fornecedor) {
      return semFornecedor();
    }
    const { demanda, contexto } = await buscarRadar(fornecedor);
    return NextResponse.json(await analisarDemanda(demanda, contexto));
  } catch (error) {
    console.error("[radar] falha na análise", error);
    return erro("Falha ao analisar a demanda.", 500);
  }
}
