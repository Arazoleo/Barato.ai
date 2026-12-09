import "server-only";
import { diaEmSaoPaulo } from "@/lib/datas";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { Conta } from "@/features/account/lib/sessao";
import { resumirDemanda, type ContextoDoFornecedor, type Demanda } from "@/features/demand/lib/demanda";
import { daLinha, filtroAtivas, type Necessidade } from "@/features/demand/lib/necessidades";

const LIDAS = 1_000;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Restaurante que aceitou receber ofertas: aparece com nome. */
export interface RestauranteNoRadar {
  id: string;
  nome: string;
  bairro: string;
  municipio: string;
  necessidades: Necessidade[];
  suaCategoria: boolean;
  jaAtendeu: boolean;
  propostaHoje: boolean;
}

/** Um restaurante no mapa, pela posição do bairro. Sem id quando ele não aceitou ofertas. */
export interface PontoDeCalor {
  bairro: string;
  municipio: string;
  uf: string;
  itens: number;
  suaCategoria: boolean;
  restauranteId: string | null;
}

export interface Radar {
  demanda: Demanda;
  contexto: ContextoDoFornecedor;
  pontos: PontoDeCalor[];
  restaurantes: RestauranteNoRadar[];
}

interface Linha {
  id: string;
  produto: string;
  categoria: string;
  quantidade: number | string | null;
  unidade: string | null;
  precisa_ate: string | null;
  restaurants: { id: string; nome: string; bairro: string; municipio: string; uf: string; receber_ofertas: boolean };
}

const conferir = <T>({ data, error }: { data: T | null; error: unknown }): T => {
  if (error) {
    throw error;
  }
  return data as T;
};

/** Demanda ativa dos restaurantes da UF do fornecedor. */
export async function buscarRadar(conta: Pick<Conta, "id" | "uf">): Promise<Radar> {
  const db = getSupabaseServer();
  const [fornecedor, linhas, cotacoes, propostas] = await Promise.all([
    db.from("suppliers").select("categorias").eq("id", conta.id).single(),
    db
      .from("restaurant_needs")
      .select("id, produto, categoria, quantidade, unidade, precisa_ate, restaurants!inner(id, nome, bairro, municipio, uf, receber_ofertas)")
      .eq("restaurants.uf", conta.uf)
      .or(filtroAtivas(diaEmSaoPaulo()))
      .order("created_at", { ascending: false })
      .limit(LIDAS),
    db.from("quotes").select("purchase_requests(restaurant_id)").eq("supplier_id", conta.id).limit(LIDAS),
    db
      .from("supplier_proposals")
      .select("restaurant_id")
      .eq("supplier_id", conta.id)
      .gte("created_at", new Date(Date.now() - UM_DIA_MS).toISOString()),
  ]);
  const { categorias } = conferir<{ categorias: string[] }>(fornecedor);
  const necessidades = conferir<Linha[]>(linhas as never);
  const atendidos = new Set(
    conferir<{ purchase_requests: { restaurant_id: string } | null }[]>(cotacoes as never).flatMap(
      ({ purchase_requests }) => purchase_requests?.restaurant_id ?? [],
    ),
  );
  const comPropostaHoje = new Set(conferir<{ restaurant_id: string }[]>(propostas).map(({ restaurant_id }) => restaurant_id));

  const demanda = resumirDemanda(
    necessidades.map(({ restaurants, produto, categoria, quantidade, unidade }) => ({
      restaurante: restaurants.id,
      bairro: restaurants.bairro,
      produto,
      categoria,
      quantidade: quantidade === null ? null : Number(quantidade),
      unidade: unidade as Necessidade["unidade"],
    })),
    categorias,
  );

  const porRestaurante = new Map<string, { restaurante: Linha["restaurants"]; necessidades: Necessidade[] }>();
  for (const linha of necessidades) {
    const grupo = porRestaurante.get(linha.restaurants.id) ?? { restaurante: linha.restaurants, necessidades: [] };
    grupo.necessidades.push(daLinha(linha));
    porRestaurante.set(linha.restaurants.id, grupo);
  }
  const grupos = [...porRestaurante.values()].map((grupo) => ({
    ...grupo,
    suaCategoria: grupo.necessidades.some(({ categoria }) => categorias.includes(categoria)),
  }));
  const nuncaAtendidos = grupos.filter(({ restaurante, suaCategoria }) => suaCategoria && !atendidos.has(restaurante.id)).length;

  return {
    demanda,
    contexto: { categorias, nuncaAtendidos },
    pontos: grupos.map(({ restaurante, necessidades: itens, suaCategoria }) => ({
      bairro: restaurante.bairro,
      municipio: restaurante.municipio,
      uf: restaurante.uf,
      itens: itens.length,
      suaCategoria,
      restauranteId: restaurante.receber_ofertas ? restaurante.id : null,
    })),
    restaurantes: grupos
      .filter(({ restaurante }) => restaurante.receber_ofertas)
      .map(({ restaurante, necessidades: itens, suaCategoria }) => ({
        id: restaurante.id,
        nome: restaurante.nome,
        bairro: restaurante.bairro,
        municipio: restaurante.municipio,
        necessidades: itens,
        suaCategoria,
        jaAtendeu: atendidos.has(restaurante.id),
        propostaHoje: comPropostaHoje.has(restaurante.id),
      }))
      .toSorted((a, b) => Number(b.suaCategoria) - Number(a.suaCategoria) || b.necessidades.length - a.necessidades.length),
  };
}
