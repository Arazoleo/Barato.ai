import type { Map as Mapa, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FornecedorNoMapa, Posicao } from "@/features/suppliers/lib/buscarNaReceita";

const BRASIL: Posicao = [-52, -14];
const VOO_MS = 4_000;
/** Intervalo entre um pino e o próximo, também usado na lista. */
export const ENTRE_PINOS_MS = 110;
const GRAUS_POR_QUADRO = 0.06;

const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Mapas do OpenFreeMap, com dados do OpenStreetMap: grátis e sem chave. */
const estiloDoTema = () =>
  `https://tiles.openfreemap.org/styles/${document.documentElement.dataset.theme === "dark" ? "dark" : "positron"}`;

export interface MapaDeFornecedores {
  /** Sai do globo e chega na cidade. Resolve no fim do voo. */
  voarAte: (centro: Posicao) => Promise<void>;
  /** Solta um pino por fornecedor localizado e enquadra todos, com o ponto de quem procura. */
  mostrar: (fornecedores: FornecedorNoMapa[], voce: Posicao | null) => void;
  limpar: () => void;
  destacar: (cnpj: string) => void;
  destruir: () => void;
}

/** Cria o globo girando. Lança erro se o navegador não tiver WebGL. */
export async function criarMapa(container: HTMLElement, aoEscolher: (cnpj: string) => void): Promise<MapaDeFornecedores> {
  const maplibre = (await import("maplibre-gl")).default;
  const mapa: Mapa = new maplibre.Map({
    container,
    style: estiloDoTema(),
    center: BRASIL,
    zoom: 1.7,
    attributionControl: { compact: true },
    // No celular, um dedo rola a página e dois movem o mapa.
    cooperativeGestures: true,
    locale: {
      "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl + rolagem para aproximar o mapa",
      "CooperativeGesturesHandler.MacHelpText": "Use ⌘ + rolagem para aproximar o mapa",
      "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
      "NavigationControl.ZoomIn": "Aproximar",
      "NavigationControl.ZoomOut": "Afastar",
    },
  });
  mapa.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
  mapa.on("style.load", () => {
    mapa.setProjection({ type: "globe" });
    // O estilo vem com os nomes em inglês.
    mapa.getStyle().layers.forEach((camada) => {
      if (camada.type === "symbol" && JSON.stringify(camada.layout?.["text-field"] ?? "").includes("name")) {
        mapa.setLayoutProperty(camada.id, "text-field", ["coalesce", ["get", "name:pt"], ["get", "name"]]);
      }
    });
  });

  let girando = !semMovimento();
  const girar = () => {
    if (girando) {
      const { lng, lat } = mapa.getCenter();
      mapa.setCenter([lng + GRAUS_POR_QUADRO, lat]);
      requestAnimationFrame(girar);
    }
  };
  requestAnimationFrame(girar);

  const tema = new MutationObserver(() => mapa.setStyle(estiloDoTema()));
  tema.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  let marcadorVoce: Marker | null = null;
  const pinos = new Map<string, { marcador: Marker; posicao: Posicao }>();

  return {
    voarAte: (centro) =>
      new Promise((resolve) => {
        girando = false;
        mapa.stop();
        mapa.once("moveend", () => resolve());
        mapa.flyTo({ center: centro, zoom: 9.5, duration: VOO_MS, curve: 1.6 });
      }),
    mostrar: (fornecedores, voce) => {
      girando = false;
      const area = new maplibre.LngLatBounds();
      fornecedores.forEach(({ cnpj, nome, posicao }) => {
        if (!posicao) {
          return;
        }
        const pino = document.createElement("button");
        pino.type = "button";
        pino.className = "pino-fornecedor";
        pino.title = nome;
        pino.setAttribute("aria-label", `Ver ${nome}`);
        pino.addEventListener("click", () => aoEscolher(cnpj));
        // O MapLibre posiciona o botão com transform, então quem anima é o filho.
        const ponta = document.createElement("span");
        ponta.style.animationDelay = `${pinos.size * ENTRE_PINOS_MS}ms`;
        pino.append(ponta);
        const marcador = new maplibre.Marker({ element: pino, anchor: "bottom" }).setLngLat(posicao).addTo(mapa);
        pinos.set(cnpj, { marcador, posicao });
        area.extend(posicao);
      });
      if (voce) {
        const ponto = document.createElement("div");
        ponto.className = "ponto-voce";
        ponto.title = "Você está aqui";
        marcadorVoce = new maplibre.Marker({ element: ponto }).setLngLat(voce).addTo(mapa);
        area.extend(voce);
      }
      if (!area.isEmpty()) {
        mapa.fitBounds(area, { padding: { top: 90, bottom: 60, left: 50, right: 50 }, maxZoom: 13, duration: 1_500 });
      }
    },
    limpar: () => {
      pinos.forEach(({ marcador }) => marcador.remove());
      pinos.clear();
      marcadorVoce?.remove();
    },
    destacar: (escolhido) => {
      pinos.forEach(({ marcador }, cnpj) => {
        marcador.getElement().dataset.ativo = String(cnpj === escolhido);
      });
      const pino = pinos.get(escolhido);
      if (pino) {
        mapa.easeTo({ center: pino.posicao, zoom: Math.max(mapa.getZoom(), 12.5), duration: 900 });
      }
    },
    destruir: () => {
      girando = false;
      tema.disconnect();
      mapa.remove();
    },
  };
}
