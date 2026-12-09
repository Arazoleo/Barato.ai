import "server-only";
import { z } from "zod";
import { diaEmSaoPaulo } from "@/lib/datas";
import { gerarJson } from "@/lib/gemini";
import { getSupabaseServer } from "@/lib/supabase/server";
import { soNumerosDosFatos } from "@/features/conversation/lib/respostaSegura";
import { MAX_PROPOSTA, MIN_PROPOSTA } from "@/features/demand/lib/limites";
import { daLinha, filtroAtivas, type Necessidade } from "@/features/demand/lib/necessidades";
import { descreverNecessidade } from "@/features/demand/lib/texto";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";

const UM_DIA_MS = 24 * 60 * 60 * 1000;

export const propostaSchema = z.object({
  restaurantId: z.uuid(),
  mensagem: z
    .string()
    .trim()
    .min(MIN_PROPOSTA, `Escreva pelo menos ${MIN_PROPOSTA} caracteres.`)
    .max(MAX_PROPOSTA, `Use até ${MAX_PROPOSTA} caracteres.`)
    .refine((texto) => !/https?:|www\./i.test(texto), "Tire os links da mensagem."),
});

interface Alvo {
  nome: string;
  bairro: string;
  necessidades: Necessidade[];
}

/** Restaurante que aceita propostas e tem necessidade ativa; nulo se não houver. */
async function buscarAlvo(restaurantId: string): Promise<Alvo | null> {
  const { data, error } = await getSupabaseServer()
    .from("restaurants")
    .select("nome, bairro, receber_ofertas, restaurant_needs(id, produto, categoria, quantidade, unidade, precisa_ate)")
    .eq("id", restaurantId)
    .or(filtroAtivas(diaEmSaoPaulo()), { referencedTable: "restaurant_needs" })
    .maybeSingle();
  if (error) {
    throw error;
  }
  const linha = data as unknown as {
    nome: string;
    bairro: string;
    receber_ofertas: boolean;
    restaurant_needs: Parameters<typeof daLinha>[0][];
  } | null;
  if (!linha?.receber_ofertas || linha.restaurant_needs.length === 0) {
    return null;
  }
  return { nome: linha.nome, bairro: linha.bairro, necessidades: linha.restaurant_needs.map(daLinha) };
}

export type ResultadoProposta = "enviada" | "nao_recebe" | "repetida";

export async function enviarProposta(supplierId: string, restaurantId: string, mensagem: string): Promise<ResultadoProposta> {
  if (!(await buscarAlvo(restaurantId))) {
    return "nao_recebe";
  }
  const db = getSupabaseServer();
  const recentes = await db
    .from("supplier_proposals")
    .select("id", { count: "exact", head: true })
    .eq("supplier_id", supplierId)
    .eq("restaurant_id", restaurantId)
    .gte("created_at", new Date(Date.now() - UM_DIA_MS).toISOString());
  if (recentes.error) {
    throw recentes.error;
  }
  if ((recentes.count ?? 0) > 0) {
    return "repetida";
  }
  const { error } = await db.from("supplier_proposals").insert({ supplier_id: supplierId, restaurant_id: restaurantId, mensagem });
  if (error) {
    throw error;
  }
  return "enviada";
}

const rascunhoSchema = z.object({ mensagem: z.string() });

const INSTRUCOES = `Você ajuda um fornecedor de alimentos a escrever a primeira mensagem para um restaurante que anotou o que vai precisar.

Escreva uma mensagem curta (até 4 frases) em nome do fornecedor, em português do Brasil, simpática e direta.

Regras:
- Cumprimente o restaurante pelo nome, diga quem é o fornecedor e cite o que o restaurante precisa e o fornecedor vende.
- Só use números que estão nos fatos. Não invente preços, descontos, prazos nem condições.
- Termine convidando para conversar ou mandar a lista completa.
- Sem links e sem emojis em excesso (no máximo um).`;

interface Remetente {
  nome: string;
  categorias: string[];
}

/** Rascunho da IA para o fornecedor editar. Texto fixo se a IA falhar ou sair das regras. */
export async function rascunharProposta(remetente: Remetente, restaurantId: string): Promise<string | null> {
  const alvo = await buscarAlvo(restaurantId);
  if (!alvo) {
    return null;
  }
  const suas = alvo.necessidades.filter(({ categoria }) => remetente.categorias.includes(categoria));
  const lista = (suas.length ? suas : alvo.necessidades).map(descreverNecessidade);
  const fixo = `Olá, ${alvo.nome}! Aqui é da ${remetente.nome}. Vi que vocês vão precisar de ${lista.join("; ")}. Trabalhamos com ${rotulos(categorias, remetente.categorias).toLowerCase()} e atendemos ${alvo.bairro}. Posso te mandar uma proposta?`.slice(
    0,
    MAX_PROPOSTA,
  );
  const fatos = [
    `Fornecedor: ${remetente.nome}`,
    `Vende: ${rotulos(categorias, remetente.categorias)}`,
    `Restaurante: ${alvo.nome}, no bairro ${alvo.bairro}`,
    "O restaurante precisa de:",
    ...lista.map((item) => `- ${item}`),
  ].join("\n");
  try {
    const { mensagem } = rascunhoSchema.parse(
      await gerarJson({
        instrucoes: INSTRUCOES,
        partes: [{ text: `Fatos:\n${fatos}` }],
        schema: z.toJSONSchema(rascunhoSchema),
        temperatura: 0.7,
        rapido: true,
      }),
    );
    const texto = mensagem.trim();
    const valido =
      texto.length >= MIN_PROPOSTA && texto.length <= MAX_PROPOSTA && !/https?:|www\./i.test(texto) && soNumerosDosFatos(texto, fatos);
    if (!valido) {
      console.warn("[radar] rascunho da IA fora das regras; usado o texto fixo");
    }
    return valido ? texto : fixo;
  } catch (error) {
    console.error("[radar] falha no rascunho da IA; usado o texto fixo", error);
    return fixo;
  }
}
