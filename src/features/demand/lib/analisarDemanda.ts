import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { gerarJson } from "@/lib/gemini";
import { soNumerosDosFatos } from "@/features/conversation/lib/respostaSegura";
import {
  fatosDaDemanda,
  observacoesFixas,
  type ContextoDoFornecedor,
  type Demanda,
  type Observacao,
} from "@/features/demand/lib/demanda";

const analiseSchema = z.object({
  observacoes: z
    .array(
      z.object({
        titulo: z.string().describe("até 5 palavras"),
        texto: z.string().describe("uma ou duas frases curtas"),
      }),
    )
    .max(3),
});

const INSTRUCOES = `Você é o analista de vendas do Barato.ai e escreve para um fornecedor de alimentos que vende para restaurantes.

Com os fatos da demanda desta semana na região dele, escreva até 3 observações que o ajudem a decidir para onde e o que vender.

Regras:
- Português do Brasil, direto, no tom de um colega do comercial. Trate o fornecedor por "você".
- Só use números que estão nos fatos, escritos com algarismos. Não calcule, não some, não estime e não use porcentagem.
- Cada número tem de continuar medindo o mesmo que nos fatos: "2 restaurantes" não vira "2 itens".
- Priorize as categorias do fornecedor e os restaurantes que nunca receberam cotação dele.
- Não invente nomes de restaurantes, preços nem prazos.
- Se não houver demanda da categoria dele, diga isso com franqueza.`;

const TAMANHO_MAXIMO = 240;

export interface Analise {
  observacoes: Observacao[];
  /** Falso quando são as observações fixas do código. */
  daIa: boolean;
}

async function perguntar(fatos: string): Promise<Observacao[] | null> {
  try {
    const { observacoes } = analiseSchema.parse(
      await gerarJson({
        instrucoes: INSTRUCOES,
        partes: [{ text: `Fatos:\n${fatos}` }],
        schema: z.toJSONSchema(analiseSchema),
        temperatura: 0.4,
        rapido: true,
      }),
    );
    const seguras = observacoes.filter(
      ({ titulo, texto }) => texto.length <= TAMANHO_MAXIMO && soNumerosDosFatos(`${titulo} ${texto}`, fatos),
    );
    if (seguras.length < observacoes.length) {
      console.warn("[radar] observação da IA com número fora dos fatos; descartada");
    }
    return seguras.length ? seguras : null;
  } catch (error) {
    console.error("[radar] falha na análise da IA", error);
    return null;
  }
}

// Mesmos fatos, mesma análise: poupa a cota do Gemini. A chave é o hash dos fatos.
const analisarComCache = unstable_cache(
  async (_chave: string, fatos: string) => {
    const observacoes = await perguntar(fatos);
    if (!observacoes) {
      // Falha não fica no cache.
      throw new Error("sem análise");
    }
    return observacoes;
  },
  ["radar-analise-v2"],
  { revalidate: 30 * 60 },
);

/** Observações da IA sobre a demanda, ou as fixas se ela falhar ou sair das regras. */
export async function analisarDemanda(demanda: Demanda, contexto: ContextoDoFornecedor): Promise<Analise> {
  if (demanda.restaurantes === 0) {
    return { observacoes: observacoesFixas(demanda, contexto), daIa: false };
  }
  const fatos = fatosDaDemanda(demanda, contexto);
  try {
    const chave = createHash("sha256").update(fatos).digest("hex");
    return { observacoes: await analisarComCache(chave, fatos), daIa: true };
  } catch {
    return { observacoes: observacoesFixas(demanda, contexto), daIa: false };
  }
}
