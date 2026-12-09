"use client";

import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Flame, Loader2, MapPin, MessageCircle, Send, Sparkles, Store, UsersRound, type LucideIcon } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { NumeroVivo } from "@/components/ui/NumeroVivo";
import { cn } from "@/lib/cn";
import { EnviarProposta } from "@/features/demand/components/EnviarProposta";
import { criarMapaDeCalor, type MapaDeCalor } from "@/features/demand/components/mapaDeCalor";
import type { Analise } from "@/features/demand/lib/analisarDemanda";
import type { PontoDeCalor, Radar, RestauranteNoRadar } from "@/features/demand/lib/buscarRadar";
import { formatarSomas } from "@/features/demand/lib/demanda";
import { descreverNecessidade, linkDoWhatsApp } from "@/features/demand/lib/texto";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";
import type { FornecedorNoMapa, Posicao } from "@/features/suppliers/lib/buscarNaReceita";
import { espalhar, localizarTodos, posicaoDoBairro } from "@/features/suppliers/lib/localizacao";

/** Espalhamento em graus: perto do centro do bairro; longe, quando só achou a cidade. */
const RAIO_BAIRRO = 0.0025;
const RAIO_CIDADE = 0.012;

interface RadarDemandaProps {
  nome: string;
  municipio: string;
  uf: string;
  centro: Posicao | null;
  radar: Radar;
}

/** Posição de cada ponto pelo bairro, espalhada para não mostrar endereço. Nula se nem a cidade for achada. */
async function posicionar(pontos: PontoDeCalor[]): Promise<(Posicao | null)[]> {
  const vistos = new Map<string, number>();
  return Promise.all(
    pontos.map(async ({ bairro, municipio, uf }) => {
      const chave = `${bairro}|${municipio}`;
      const indice = vistos.get(chave) ?? 0;
      vistos.set(chave, indice + 1);
      try {
        const { posicao, exato } = await posicaoDoBairro(bairro, municipio, uf);
        return espalhar(posicao, indice, exato ? RAIO_BAIRRO : RAIO_CIDADE);
      } catch {
        return null;
      }
    }),
  );
}

interface NumeroProps {
  icone: LucideIcon;
  valor: number;
  nome: string;
  destaque?: boolean;
}

function Numero({ icone: Icone, valor, nome, destaque }: NumeroProps) {
  return (
    <div className={cn("rounded-2xl border p-4 backdrop-blur", destaque ? "border-accent-500/60 bg-accent-500/10" : "border-white/10 bg-white/5")}>
      <Icone className={cn("size-5", destaque ? "text-accent-500" : "text-[#93b4ff]")} aria-hidden />
      <p className="mt-2 text-3xl font-bold text-white">
        <NumeroVivo valor={valor} />
      </p>
      <p className="text-xs text-white/70">{nome}</p>
    </div>
  );
}

function Barras({ titulo, icone: Icone, linhas }: { titulo: string; icone: LucideIcon; linhas: { nome: string; valor: number; detalhe: string; sua: boolean }[] }) {
  const maior = Math.max(1, ...linhas.map(({ valor }) => valor));
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-titulo">
        <Icone className="size-5 text-accent-600" aria-hidden />
        {titulo}
      </h2>
      {linhas.length === 0 ? (
        <p className="text-sm text-slate-600">Nada por aqui ainda.</p>
      ) : (
        <ul className="space-y-3">
          {linhas.map(({ nome, valor, detalhe, sua }, i) => (
            <li key={nome} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-titulo">
                  {nome}
                  {sua && <span className="ml-2 rounded-full bg-accent-50 px-2 py-0.5 text-xs font-semibold text-accent-600">você vende</span>}
                </span>
                <span className="shrink-0 text-xs text-slate-500">{detalhe}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  style={{ width: `${(valor / maior) * 100}%`, animationDelay: `${i * 80}ms` }}
                  className={cn("h-full origin-left animate-barra rounded-full", sua ? "bg-gradient-to-r from-accent-500 to-amber-300" : "bg-brand-500")}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Aba do fornecedor: onde estão os restaurantes que precisam e o que eles pedem (`radar-demanda.md`). */
export function RadarDemanda({ nome, municipio, uf, centro, radar }: RadarDemandaProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaDeCalor | null>(null);
  const [semMapa, setSemMapa] = useState(false);
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [propondo, setPropondo] = useState<RestauranteNoRadar | null>(null);
  const [enviadas, setEnviadas] = useState<Set<string>>(new Set());
  const [fora, setFora] = useState<FornecedorNoMapa[] | null>(null);
  const [buscandoFora, setBuscandoFora] = useState(false);
  const [erroFora, setErroFora] = useState<string | null>(null);
  const { demanda, contexto, pontos, restaurantes } = radar;

  useEffect(() => {
    let mapa: MapaDeCalor | null = null;
    let saiu = false;
    const escolher = (id: string) => {
      setEscolhido(id);
      document.getElementById(`radar-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    criarMapaDeCalor(areaRef.current!, centro, escolher)
      .then(async (criado) => {
        if (saiu) {
          criado.destruir();
          return;
        }
        mapa = criado;
        mapaRef.current = criado;
        const posicoes = await posicionar(pontos);
        criado.calor(
          pontos.flatMap((ponto, i) => {
            const posicao = posicoes[i];
            return posicao ? [{ posicao, peso: ponto.itens, suaCategoria: ponto.suaCategoria }] : [];
          }),
        );
        criado.pinos(
          "restaurante",
          pontos.flatMap(({ restauranteId }, i) => {
            const posicao = posicoes[i];
            const restaurante = restaurantes.find(({ id }) => id === restauranteId);
            return posicao && restaurante ? [{ id: restaurante.id, nome: restaurante.nome, posicao }] : [];
          }),
        );
      })
      .catch((error) => {
        console.error("Mapa indisponível neste navegador", error);
        setSemMapa(true);
      });
    fetch("/api/radar/analysis")
      .then((res) => (res.ok ? (res.json() as Promise<Analise>) : null))
      .then((resposta) => !saiu && setAnalise(resposta ?? { observacoes: [], daIa: false }))
      .catch(() => setAnalise({ observacoes: [], daIa: false }));
    return () => {
      saiu = true;
      mapa?.destruir();
      mapaRef.current = null;
    };
  }, [centro, pontos, restaurantes]);

  useEffect(() => {
    if (escolhido) {
      mapaRef.current?.destacar(escolhido);
    }
  }, [escolhido]);

  const buscarFora = async () => {
    setBuscandoFora(true);
    setErroFora(null);
    try {
      const res = await fetch("/api/radar/prospects");
      const dados = (await res.json()) as { restaurantes?: Parameters<typeof localizarTodos>[0]; error?: string };
      if (!res.ok || !dados.restaurantes) {
        throw new Error(dados.error ?? "Falha ao buscar.");
      }
      const localizados = await localizarTodos(dados.restaurantes, { municipio, uf }, centro);
      setFora(localizados);
      mapaRef.current?.pinos(
        "fora",
        localizados.flatMap(({ cnpj, nome: nomeDoRestaurante, posicao }) => (posicao ? [{ id: cnpj, nome: nomeDoRestaurante, posicao }] : [])),
      );
    } catch (error) {
      setErroFora(error instanceof Error ? error.message : "Falha ao buscar.");
    } finally {
      setBuscandoFora(false);
    }
  };

  const suasCategorias = rotulos(categorias, contexto.categorias).toLowerCase();

  return (
    <>
      <header className="space-y-2">
        <p className="inline-flex items-center gap-2 rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-600">
          <span className="relative flex size-2">
            <span className="absolute inset-0 animate-ping rounded-full bg-accent-500 motion-reduce:hidden" />
            <span className="relative size-2 rounded-full bg-accent-500" />
          </span>
          Demanda desta semana em {uf}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Radar de demanda</h1>
        <p className="text-sm text-slate-600">
          O que os restaurantes da região anotaram que vão precisar. Você vende {suasCategorias}.
        </p>
      </header>

      <section aria-label="Mapa da demanda" className="ceu-estrelado space-y-4 rounded-3xl p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Numero icone={Store} valor={demanda.restaurantes} nome="restaurantes com necessidade" />
          <Numero icone={Flame} valor={demanda.itens} nome="itens pedidos" />
          <Numero icone={BadgeCheck} valor={demanda.daSuaCategoria} nome="pedem o que você vende" destaque={demanda.daSuaCategoria > 0} />
          <Numero icone={UsersRound} valor={contexto.nuncaAtendidos} nome="ainda não são seus clientes" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="relative h-80 overflow-hidden rounded-2xl ring-1 ring-white/10 sm:h-[28rem] lg:col-span-2">
            <div ref={areaRef} className="size-full" />
            {semMapa && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/80">O mapa não abriu neste navegador.</p>}
            <div className="pointer-events-none absolute top-3 left-3 space-y-2 rounded-xl bg-navy-950/80 p-3 text-xs text-white/80 backdrop-blur">
              <div className="flex items-center gap-2">
                <span>menos</span>
                <span aria-hidden className="h-2 w-24 rounded-full bg-gradient-to-r from-[#1d3a78] via-[#a855f7] to-[#fde68a]" />
                <span>mais demanda</span>
              </div>
              <p className="flex items-center gap-2">
                <span aria-hidden className="size-2.5 rounded-full bg-accent-500" />
                aceita propostas
                {fora && (
                  <>
                    <span aria-hidden className="ml-2 size-2.5 rounded-full bg-slate-400" />
                    fora do Barato.ai
                  </>
                )}
              </p>
            </div>
          </div>

          <div aria-live="polite" className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-white backdrop-blur">
            <h2 className="flex items-center gap-2 font-semibold">
              <Sparkles className="size-5 text-accent-500" aria-hidden />
              {analise && !analise.daIa ? "Resumo da semana" : "Análise da IA"}
            </h2>
            {!analise ? (
              <div className="space-y-3" role="status" aria-label="Analisando a demanda">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="space-y-2 rounded-xl bg-white/5 p-3">
                    <div className="h-3 w-1/2 animate-pulse rounded bg-white/20" />
                    <div className="h-3 w-full animate-pulse rounded bg-white/10" />
                  </div>
                ))}
              </div>
            ) : (
              <ul className="space-y-3">
                {analise.observacoes.map(({ titulo, texto }, i) => (
                  <li key={titulo} style={{ animationDelay: `${i * 150}ms` }} className="animate-message-in rounded-xl bg-white/5 p-3">
                    <p className="text-sm font-semibold text-accent-500">{titulo}</p>
                    <p className="mt-1 text-sm text-white/85">{texto}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-auto text-xs text-white/50">Feita com os números agregados, sem dados dos restaurantes.</p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Barras
          titulo="Em alta"
          icone={Flame}
          linhas={demanda.emAlta.map((item) => ({
            nome: item.produto,
            valor: item.restaurantes,
            detalhe: [plural(item.restaurantes, "restaurante", "restaurantes"), formatarSomas(item)].filter(Boolean).join(" · "),
            sua: item.suaCategoria,
          }))}
        />
        <Barras
          titulo="Bairros mais quentes"
          icone={MapPin}
          linhas={demanda.bairros.map(({ bairro, restaurantes: quantos, itens, daSuaCategoria }) => ({
            nome: bairro,
            valor: quantos,
            detalhe: `${plural(quantos, "restaurante", "restaurantes")} · ${plural(itens, "item", "itens")}`,
            sua: daSuaCategoria > 0,
          }))}
        />
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-titulo">Restaurantes que precisam</h2>
          <p className="text-sm text-slate-600">Só aparecem os que aceitaram receber propostas. Os outros estão no mapa, sem nome.</p>
        </div>
        {restaurantes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
            Nenhum restaurante aceitando propostas agora. Volte mais tarde.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {restaurantes.map((restaurante) => {
              const enviada = restaurante.propostaHoje || enviadas.has(restaurante.id);
              return (
                <li
                  key={restaurante.id}
                  id={`radar-${restaurante.id}`}
                  className={cn(
                    "flex scroll-mt-24 flex-col gap-3 rounded-2xl border bg-superficie p-4 transition-shadow",
                    escolhido === restaurante.id ? "border-accent-500 ring-2 ring-accent-500" : "border-slate-200",
                  )}
                >
                  <button type="button" onClick={() => setEscolhido(restaurante.id)} className="text-left focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none">
                    <p className="font-semibold text-titulo">{restaurante.nome}</p>
                    <p className="text-xs text-slate-500">
                      {restaurante.bairro}, {restaurante.municipio}
                      {restaurante.jaAtendeu && " · já recebeu cotação sua"}
                    </p>
                  </button>
                  <ul className="flex flex-wrap gap-1.5">
                    {restaurante.necessidades.map((necessidade) => (
                      <li
                        key={necessidade.id}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs",
                          contexto.categorias.includes(necessidade.categoria) ? "bg-accent-50 font-semibold text-accent-600" : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {descreverNecessidade(necessidade)}
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant={restaurante.suaCategoria ? "primary" : "secondary"}
                    disabled={enviada}
                    onClick={() => setPropondo(restaurante)}
                    className="mt-auto w-fit"
                  >
                    <Send className="size-4" aria-hidden />
                    {enviada ? "Proposta enviada" : "Enviar proposta"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-titulo">Fora do Barato.ai</h2>
            <p className="text-sm text-slate-600">
              Restaurantes de {municipio} nos dados abertos da Receita. O Barato.ai não escreve para eles: você chama pelo seu WhatsApp.
            </p>
          </div>
          {!fora && (
            <Button variant="secondary" onClick={buscarFora} disabled={buscandoFora}>
              {buscandoFora ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Store className="size-4" aria-hidden />}
              {buscandoFora ? "Procurando…" : "Mostrar restaurantes da cidade"}
            </Button>
          )}
        </div>
        {erroFora && (
          <p role="alert" className="text-sm text-red-600">
            {erroFora}
          </p>
        )}
        {fora && (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fora.map((restaurante) => (
              <li key={restaurante.cnpj} id={`radar-${restaurante.cnpj}`} className={cn("flex scroll-mt-24 flex-col gap-2 rounded-2xl border bg-superficie p-4", escolhido === restaurante.cnpj ? "border-slate-400 ring-2 ring-slate-400" : "border-slate-200")}>
                <p className="font-semibold break-words text-titulo">{restaurante.nome}</p>
                <p className="text-xs text-slate-500">{restaurante.bairro || municipio}</p>
                {restaurante.celular ? (
                  <a
                    href={linkDoWhatsApp(
                      restaurante.telefone,
                      `Olá! Aqui é da ${nome}. Atendemos restaurantes${restaurante.bairro ? ` em ${restaurante.bairro}` : ""} com ${suasCategorias}. Posso te mandar uma proposta?`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(buttonClass("secondary"), "mt-auto w-fit")}
                  >
                    <MessageCircle className="size-4" aria-hidden />
                    Chamar no WhatsApp
                  </a>
                ) : (
                  <p className="mt-auto text-sm text-slate-600">Telefone fixo: {restaurante.telefone}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {propondo && (
        <EnviarProposta
          restaurante={propondo}
          onFechar={() => setPropondo(null)}
          onEnviada={() => {
            setEnviadas((atual) => new Set(atual).add(propondo.id));
            setPropondo(null);
          }}
        />
      )}
    </>
  );
}
