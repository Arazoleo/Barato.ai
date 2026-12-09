import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  daLinha,
  filtroAtivas,
  MAX_NECESSIDADES,
  type Necessidade,
  type NecessidadeNova,
} from "@/features/demand/lib/necessidades";

const PROPOSTAS_LIDAS = 20;

export interface PropostaRecebida {
  id: string;
  fornecedor: string;
  categorias: string[];
  /** DDD e número, só dígitos. */
  telefone: string;
  mensagem: string;
  em: string;
}

export interface MinhasNecessidades {
  necessidades: Necessidade[];
  propostas: PropostaRecebida[];
  receberOfertas: boolean;
}

const COLUNAS = "id, produto, categoria, quantidade, unidade, precisa_ate";

export async function buscarNecessidadesAtivas(restaurantId: string): Promise<Necessidade[]> {
  const { data, error } = await getSupabaseServer()
    .from("restaurant_needs")
    .select(COLUNAS)
    .eq("restaurant_id", restaurantId)
    .or(filtroAtivas(diaEmSaoPaulo()))
    .order("created_at");
  if (error) {
    throw error;
  }
  return data.map(daLinha);
}

/** Propostas dos fornecedores. Lança erro se a tabela não existir: quem chama decide. */
export async function buscarPropostas(restaurantId: string): Promise<PropostaRecebida[]> {
  const { data, error } = await getSupabaseServer()
    .from("supplier_proposals")
    .select("id, mensagem, created_at, suppliers(nome, categorias, telefone)")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(PROPOSTAS_LIDAS);
  if (error) {
    throw error;
  }
  return (
    data as unknown as {
      id: string;
      mensagem: string;
      created_at: string;
      suppliers: { nome: string; categorias: string[]; telefone: string };
    }[]
  ).map(({ id, mensagem, created_at, suppliers }) => ({
    id,
    fornecedor: suppliers.nome,
    categorias: suppliers.categorias,
    telefone: suppliers.telefone.replace(/\D/g, ""),
    mensagem,
    em: created_at,
  }));
}

export async function buscarMinhasNecessidades(restaurantId: string): Promise<MinhasNecessidades> {
  const [necessidades, propostas, restaurante] = await Promise.all([
    buscarNecessidadesAtivas(restaurantId),
    buscarPropostas(restaurantId),
    getSupabaseServer().from("restaurants").select("receber_ofertas").eq("id", restaurantId).single(),
  ]);
  if (restaurante.error) {
    throw restaurante.error;
  }
  return { necessidades, propostas, receberOfertas: restaurante.data.receber_ofertas as boolean };
}

/** Grava até completar o máximo de ativas. Devolve as que entraram. */
export async function gravarNecessidades(restaurantId: string, novas: NecessidadeNova[]): Promise<Necessidade[]> {
  const vagas = MAX_NECESSIDADES - (await buscarNecessidadesAtivas(restaurantId)).length;
  if (vagas <= 0 || novas.length === 0) {
    return [];
  }
  const { data, error } = await getSupabaseServer()
    .from("restaurant_needs")
    .insert(
      novas.slice(0, vagas).map(({ produto, categoria, quantidade, unidade, precisaAte }) => ({
        restaurant_id: restaurantId,
        produto,
        categoria,
        quantidade,
        unidade,
        precisa_ate: precisaAte,
      })),
    )
    .select(COLUNAS);
  if (error) {
    throw error;
  }
  return data.map(daLinha);
}

/** Falso se a necessidade não for deste restaurante. */
export async function tirarNecessidade(restaurantId: string, id: string): Promise<boolean> {
  const { data, error } = await getSupabaseServer()
    .from("restaurant_needs")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .select("id");
  if (error) {
    throw error;
  }
  return data.length > 0;
}

export async function mudarVisibilidade(restaurantId: string, receberOfertas: boolean): Promise<void> {
  const { error } = await getSupabaseServer()
    .from("restaurants")
    .update({ receber_ofertas: receberOfertas })
    .eq("id", restaurantId);
  if (error) {
    throw error;
  }
}

export interface PropostaDoRestaurante {
  supplierId: string;
  fornecedor: string;
  categorias: string[];
}

/** Proposta recebida por este restaurante; nula se não existir ou for de outro. */
export async function buscarPropostaDoRestaurante(
  propostaId: string,
  restaurantId: string,
): Promise<PropostaDoRestaurante | null> {
  const { data, error } = await getSupabaseServer()
    .from("supplier_proposals")
    .select("supplier_id, suppliers(nome, categorias)")
    .eq("id", propostaId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const linha = data as unknown as { supplier_id: string; suppliers: { nome: string; categorias: string[] } } | null;
  return linha && { supplierId: linha.supplier_id, fornecedor: linha.suppliers.nome, categorias: linha.suppliers.categorias };
}
