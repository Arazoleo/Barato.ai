"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { NumeroVivo } from "@/components/ui/NumeroVivo";
import { cn } from "@/lib/cn";
import { Fornecedor, idDoCard } from "@/features/suppliers/components/Fornecedor";
import { criarMapa, ENTRE_PINOS_MS, type MapaDeFornecedores } from "@/features/suppliers/components/mapa";
import type { FornecedorNoMapa, Posicao } from "@/features/suppliers/lib/buscarNaReceita";
import { ChoiceChip } from "@/features/onboarding/components/chat/ChoiceChip";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { postJson } from "@/features/orders/lib/postJson";

interface ExplorarFornecedoresProps {
  municipio: string;
  centro: Posicao | null;
  categoriaInicial: string;
}

/** Procura no mapa atacadistas da cidade que ainda não estão no Barato.ai. O dono convida pelo próprio telefone. */
export function ExplorarFornecedores({ municipio, centro, categoriaInicial }: ExplorarFornecedoresProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaDeFornecedores | null>(null);
  const [categoria, setCategoria] = useState(categoriaInicial);
  const [fornecedores, setFornecedores] = useState<FornecedorNoMapa[] | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [semMapa, setSemMapa] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const nomeDaCategoria = rotulos(categorias, [categoria]).toLowerCase();
  const convite = fornecedores
    ? `Olá! Tenho um restaurante em ${municipio} e faço cotações de ${nomeDaCategoria} pelo Barato.ai. ` +
      `Para receber meus próximos pedidos, é só se cadastrar: ${window.location.origin}`
    : "";
  const noMapa = fornecedores?.filter(({ posicao }) => posicao).length ?? 0;

  const escolher = useCallback((cnpj: string) => {
    setEscolhido(cnpj);
    mapaRef.current?.destacar(cnpj);
    document.getElementById(idDoCard(cnpj))?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  useEffect(() => {
    let saiu = false;
    criarMapa(areaRef.current!, escolher)
      .then((mapa) => {
        if (saiu) {
          mapa.destruir();
        } else {
          mapaRef.current = mapa;
        }
      })
      .catch((error) => {
        console.error("Mapa indisponível neste navegador", error);
        setSemMapa(true);
      });
    return () => {
      saiu = true;
      mapaRef.current?.destruir();
      mapaRef.current = null;
    };
  }, [escolher]);

  const recomecar = (nova: string) => {
    setCategoria(nova);
    setFornecedores(null);
    setEscolhido(null);
    setCopiado(false);
    setErro(null);
    mapaRef.current?.limpar();
  };

  const buscar = async () => {
    recomecar(categoria);
    setBuscando(true);
    try {
      const [resposta] = await Promise.all([
        postJson<{ fornecedores: FornecedorNoMapa[] }>("/api/suppliers", { categoria }),
        centro && mapaRef.current?.voarAte(centro),
      ]);
      setFornecedores(resposta.fornecedores);
      mapaRef.current?.mostrar(resposta.fornecedores);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível buscar.");
    } finally {
      setBuscando(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(convite);
      setCopiado(true);
    } catch {
      setErro("Não consegui copiar o convite.");
    }
  };

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Encontrar fornecedores</h1>
        <p className="mt-1 text-sm text-slate-600">
          Atacadistas de {municipio} que ainda não estão no Barato.ai. Quem você convidar e se cadastrar recebe os seus
          próximos pedidos.
        </p>
      </header>

      <div className="space-y-4">
        <div role="radiogroup" aria-label="Categoria" className="flex flex-wrap gap-2">
          {categorias.map((opcao) => (
            <ChoiceChip
              key={opcao.value}
              option={opcao}
              multiple={false}
              selected={categoria === opcao.value}
              onClick={() => !buscando && recomecar(opcao.value)}
            />
          ))}
        </div>
        <Button disabled={buscando} onClick={buscar} className="px-6 py-3">
          {buscando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
          {buscando ? "Procurando..." : "Procurar no mapa"}
        </Button>
        {erro && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {erro}
          </p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div
          className={cn(
            "ceu-estrelado relative h-[26rem] overflow-hidden rounded-3xl border border-slate-200 shadow-sm lg:col-span-3 lg:h-[34rem]",
            semMapa && "hidden",
          )}
        >
          <div ref={areaRef} className="size-full" role="region" aria-label="Mapa de fornecedores" />
          {buscando && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
              <div className="relative size-72 overflow-hidden rounded-full border border-accent-500/60 sm:size-80">
                <div className="absolute inset-0 animate-radar rounded-full bg-[conic-gradient(from_0deg,transparent_65%,var(--color-accent-500))] opacity-60" />
                <div className="absolute inset-12 rounded-full border border-accent-500/40" />
                <div className="absolute inset-24 rounded-full border border-accent-500/40" />
                <div className="absolute top-1/2 left-1/2 size-3 -translate-1/2 rounded-full bg-accent-500" />
              </div>
            </div>
          )}
          <p
            role="status"
            className="pointer-events-none absolute top-4 left-4 max-w-[70%] rounded-2xl bg-navy-900/90 px-4 py-2 text-sm font-medium text-white shadow-lg empty:hidden"
          >
            {buscando && `Procurando atacadistas de ${nomeDaCategoria} em ${municipio}...`}
            {fornecedores && (
              <>
                <NumeroVivo valor={fornecedores.length} className="mr-1 text-lg font-bold text-accent-500" />
                {fornecedores.length === 1 ? "encontrado" : "encontrados"}
                {noMapa < fornecedores.length && `, ${noMapa} no mapa`}
              </>
            )}
          </p>
        </div>

        <section aria-label="Fornecedores encontrados" className={cn("min-w-0 lg:col-span-2", semMapa && "lg:col-span-5")}>
          {!fornecedores ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-600">
              Escolha a categoria e toque em &quot;Procurar no mapa&quot;.
            </p>
          ) : (
            <div className="space-y-3 lg:flex lg:h-[34rem] lg:flex-col">
              <p className="text-xs text-slate-600">
                {fornecedores.length === 0
                  ? `Nenhum atacadista novo de ${nomeDaCategoria} em ${municipio}. Tente outra categoria.`
                  : "Dados públicos da Receita Federal, que podem estar desatualizados. O pino mostra a região do CEP."}
              </p>
              {fornecedores.length > 0 && (
                <>
                  <Button variant="secondary" onClick={copiar} className="self-start">
                    <Copy className="size-4" aria-hidden />
                    {copiado ? "Convite copiado" : "Copiar convite"}
                  </Button>
                  <ul className="space-y-2 p-px lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
                    {fornecedores.map((dados, i) => (
                      <Fornecedor
                        key={dados.cnpj}
                        dados={dados}
                        convite={convite}
                        ativo={escolhido === dados.cnpj}
                        atrasoMs={i * ENTRE_PINOS_MS}
                        aoVerNoMapa={() => escolher(dados.cnpj)}
                      />
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
