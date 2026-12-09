"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Loader2, Search } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { NumeroVivo } from "@/components/ui/NumeroVivo";
import { cn } from "@/lib/cn";
import { Fornecedor, idDoCard } from "@/features/suppliers/components/Fornecedor";
import { criarMapa, ENTRE_PINOS_MS, type MapaDeFornecedores } from "@/features/suppliers/components/mapa";
import type { FornecedorEncontrado, FornecedorNoMapa, Posicao } from "@/features/suppliers/lib/buscarNaReceita";
import {
  cidadeDe,
  distanciaKm,
  localizarTodos,
  minhaPosicao,
  ordenarPorDistancia,
  type Cidade,
} from "@/features/suppliers/lib/localizacao";
import type { PedidoAberto } from "@/features/suppliers/lib/rede";
import { textoDoConvite } from "@/features/invites/lib/texto";
import { ChoiceChip } from "@/features/onboarding/components/chat/ChoiceChip";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import { postJson } from "@/features/orders/lib/postJson";

const MAXIMO = 20;

/** De onde a busca parte. */
type Base = "perto" | "cadastro";

interface ExplorarFornecedoresProps {
  /** Cidade do cadastro do restaurante e o centro dela. */
  municipio: string;
  uf: string;
  centro: Posicao | null;
  /** Pedidos abertos do dono. Com um escolhido, o convite leva a ele. */
  pedidos: PedidoAberto[];
  pedidoInicial: PedidoAberto | null;
}

/** Procura no mapa atacadistas perto do dono, ou na cidade do cadastro, que ainda não estão no Barato.ai. O dono convida pelo próprio telefone. */
export function ExplorarFornecedores({ municipio, uf, centro, pedidos, pedidoInicial }: ExplorarFornecedoresProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaDeFornecedores | null>(null);
  const [categoria, setCategoria] = useState(pedidoInicial?.categoria ?? "hortifruti");
  const [pedido, setPedido] = useState(pedidoInicial);
  const [fornecedores, setFornecedores] = useState<FornecedorNoMapa[] | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [semMapa, setSemMapa] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [base, setBase] = useState<Base>("perto");
  /** Cidade, nula enquanto localiza, e posição da última busca. Sem posição, a busca foi pela cidade do cadastro. */
  const [onde, setOnde] = useState<{ municipio: string | null; voce: Posicao | null }>({ municipio, voce: null });

  const nomeDaCategoria = rotulos(categorias, [categoria]).toLowerCase();
  const montarConvite = () =>
    pedido
      ? textoDoConvite(window.location.origin, pedido.token, pedido.categoria)
      : `Olá! Tenho um restaurante em ${onde.municipio} e faço cotações de ${nomeDaCategoria} pelo Barato.ai. ` +
        `Para receber meus próximos pedidos, é só se cadastrar: ${window.location.origin}`;
  const convite = fornecedores ? montarConvite() : "";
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

  const escolherPedido = (novo: PedidoAberto | null) => {
    setPedido(novo);
    recomecar(novo?.categoria ?? categoria);
  };

  const buscar = async () => {
    recomecar(categoria);
    setBuscando(true);
    setOnde({ municipio: base === "perto" ? null : municipio, voce: null });
    try {
      let voce: Posicao | null = null;
      let cidade: Cidade = { municipio, uf };
      if (base === "perto") {
        try {
          voce = await minhaPosicao();
          cidade = await cidadeDe(voce);
        } catch (error) {
          console.error("Localização indisponível", error);
          voce = null;
          setErro(`Não consegui usar sua localização, então procurei em ${municipio}. Confira a permissão do navegador.`);
        }
      }
      setOnde({ municipio: cidade.municipio, voce });
      const partida = voce ?? centro;
      const procurar = async () => {
        const { fornecedores: todos } = await postJson<{ fornecedores: FornecedorEncontrado[] }>("/api/suppliers", {
          categoria,
          cidade,
        });
        return voce
          ? ordenarPorDistancia(await localizarTodos(todos, cidade, voce), voce).slice(0, MAXIMO)
          : localizarTodos(todos.slice(0, MAXIMO), cidade, partida);
      };
      const [achados] = await Promise.all([procurar(), partida && mapaRef.current?.voarAte(partida)]);
      setFornecedores(achados);
      mapaRef.current?.mostrar(achados, voce);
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
          Atacadistas da região que ainda não estão no Barato.ai.{" "}
          {pedido
            ? "Quem aceitar o seu convite recebe este pedido na hora, pelo WhatsApp do agente."
            : "Quem você convidar e se cadastrar recebe os seus próximos pedidos."}
        </p>
      </header>

      <div className="space-y-4">
        {pedidos.length > 0 && (
          <div className="space-y-2">
            <p id="para-qual-pedido" className="text-sm font-semibold text-titulo">
              Para qual pedido?
            </p>
            <div role="radiogroup" aria-labelledby="para-qual-pedido" className="flex flex-wrap gap-2">
              {pedidos.map((aberto) => (
                <ChoiceChip
                  key={aberto.token}
                  option={{ value: aberto.token, label: `${rotulos(categorias, [aberto.categoria])}: ${aberto.produtos}` }}
                  multiple={false}
                  selected={pedido?.token === aberto.token}
                  onClick={() => !buscando && escolherPedido(aberto)}
                />
              ))}
              <ChoiceChip
                option={{ value: "proximos", label: "Próximos pedidos" }}
                multiple={false}
                selected={pedido === null}
                onClick={() => !buscando && escolherPedido(null)}
              />
            </div>
          </div>
        )}
        {!pedido && (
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
        )}
        <div role="radiogroup" aria-label="Onde procurar" className="flex flex-wrap gap-2">
          {[
            { value: "perto", label: "Perto de mim" },
            { value: "cadastro", label: `Cidade do cadastro: ${municipio}` },
          ].map((opcao) => (
            <ChoiceChip
              key={opcao.value}
              option={opcao}
              multiple={false}
              selected={base === opcao.value}
              onClick={() => !buscando && setBase(opcao.value as Base)}
            />
          ))}
        </div>
        <Button disabled={buscando} onClick={buscar} className="px-6 py-3">
          {buscando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
          {buscando ? "Procurando..." : "Procurar no mapa"}
        </Button>
        {pedido && (
          <Link href={`/orders/${pedido.token}`} className={buttonClass("ghost", "py-3")}>
            Voltar ao pedido
          </Link>
        )}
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
            {buscando && `Procurando atacadistas de ${nomeDaCategoria} ${onde.municipio ? `em ${onde.municipio}` : "perto de você"}...`}
            {fornecedores && (
              <>
                <NumeroVivo valor={fornecedores.length} className="mr-1 text-lg font-bold text-accent-500" />
                {fornecedores.length === 1 ? "encontrado" : "encontrados"} em {onde.municipio}
                {noMapa < fornecedores.length && `, ${noMapa} no mapa`}
              </>
            )}
          </p>
        </div>

        <section aria-label="Fornecedores encontrados" className={cn("min-w-0 lg:col-span-2", semMapa && "lg:col-span-5")}>
          {!fornecedores ? (
            <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-600">
              {pedido ? "Toque" : "Escolha a categoria e toque"} em &quot;Procurar no mapa&quot;.
            </p>
          ) : (
            <div className="space-y-3 lg:flex lg:h-[34rem] lg:flex-col">
              <p className="text-xs text-slate-600">
                {fornecedores.length === 0
                  ? `Nenhum atacadista novo de ${nomeDaCategoria} em ${onde.municipio}.${pedido ? "" : " Tente outra categoria."}`
                  : "Dados públicos da Receita Federal, que podem estar desatualizados. O pino pode ser aproximado."}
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
                        km={onde.voce && dados.posicao && distanciaKm(onde.voce, dados.posicao)}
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
