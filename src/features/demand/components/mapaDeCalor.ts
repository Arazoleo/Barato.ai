import type { GeoJSONSource, Map as Mapa, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Posicao } from "@/features/suppliers/lib/buscarNaReceita";

const BRASIL: Posicao = [-52, -14];

export interface PontoNoMapa {
  posicao: Posicao;
  peso: number;
  suaCategoria: boolean;
}

export interface PinoNoMapa {
  id: string;
  nome: string;
  posicao: Posicao;
}

export interface MapaDeCalor {
  calor: (pontos: PontoNoMapa[]) => void;
  /** Restaurantes com nome (laranja) ou fora do Barato.ai (cinza). */
  pinos: (tipo: "restaurante" | "fora", pinos: PinoNoMapa[]) => void;
  destacar: (id: string) => void;
  destruir: () => void;
}

const comoGeoJson = (pontos: PontoNoMapa[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: pontos.map(({ posicao, peso, suaCategoria }) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: posicao },
    properties: { peso, sua: suaCategoria ? 1 : 0 },
  })),
});

/** Mapa escuro com o calor da demanda. Lança erro se o navegador não tiver WebGL. */
export async function criarMapaDeCalor(
  container: HTMLElement,
  centro: Posicao | null,
  aoEscolher: (id: string) => void,
): Promise<MapaDeCalor> {
  const maplibre = (await import("maplibre-gl")).default;
  const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mapa: Mapa = new maplibre.Map({
    container,
    style: "https://tiles.openfreemap.org/styles/dark",
    center: centro ?? BRASIL,
    zoom: 3,
    attributionControl: { compact: true },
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

  let pendentes: PontoNoMapa[] = [];
  const pronto = new Promise<void>((resolve) => mapa.once("load", () => resolve()));

  void pronto.then(() => {
    mapa.getStyle().layers.forEach((camada) => {
      if (camada.type === "symbol" && JSON.stringify(camada.layout?.["text-field"] ?? "").includes("name")) {
        mapa.setLayoutProperty(camada.id, "text-field", ["coalesce", ["get", "name:pt"], ["get", "name"]]);
      }
    });
    mapa.addSource("demanda", { type: "geojson", data: comoGeoJson(pendentes) });
    mapa.addLayer({
      id: "demanda-calor",
      type: "heatmap",
      source: "demanda",
      maxzoom: 16,
      paint: {
        // A categoria do fornecedor pesa o dobro: o calor mostra onde ele vende.
        "heatmap-weight": ["*", ["+", 1, ["get", "sua"]], ["min", 1, ["/", ["get", "peso"], 4]]],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 8, 1.4, 14, 3],
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 8, 30, 12, 60, 15, 90],
        "heatmap-opacity": 0.85,
        "heatmap-color": [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0,
          "rgba(7,19,48,0)",
          0.2,
          "#1d3a78",
          0.4,
          "#3b6ef6",
          0.6,
          "#a855f7",
          0.8,
          "#f97316",
          1,
          "#fde68a",
        ],
      },
    });
    mapa.addLayer({
      id: "demanda-pontos",
      type: "circle",
      source: "demanda",
      minzoom: 12,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["get", "peso"], 1, 4, 10, 9],
        "circle-color": ["case", ["==", ["get", "sua"], 1], "#f97316", "#93b4ff"],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 1,
        "circle-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0, 13, 0.9],
        "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0, 13, 1],
      },
    });
  });

  const marcadores = new Map<string, Marker>();

  return {
    calor: (pontos) => {
      pendentes = pontos;
      void pronto.then(() => {
        (mapa.getSource("demanda") as GeoJSONSource).setData(comoGeoJson(pontos));
        // Voa até a demanda; sem pontos, até a cidade.
        const area = new maplibre.LngLatBounds();
        pontos.forEach(({ posicao }) => area.extend(posicao));
        const duration = semMovimento ? 0 : 3_500;
        if (!area.isEmpty()) {
          mapa.fitBounds(area, { padding: { top: 60, bottom: 110, left: 50, right: 60 }, maxZoom: 13, duration, curve: 1.5 });
        } else if (centro) {
          mapa.flyTo({ center: centro, zoom: 10.5, duration, curve: 1.5 });
        }
      });
    },
    pinos: (tipo, lista) => {
      lista.forEach(({ id, nome, posicao }, i) => {
        marcadores.get(id)?.remove();
        const pino = document.createElement("button");
        pino.type = "button";
        pino.className = tipo === "restaurante" ? "pino-radar" : "pino-radar pino-radar-fora";
        pino.title = nome;
        pino.setAttribute("aria-label", `Ver ${nome}`);
        pino.addEventListener("click", () => aoEscolher(id));
        const ponta = document.createElement("span");
        ponta.style.animationDelay = `${i * 90}ms`;
        pino.append(ponta);
        marcadores.set(id, new maplibre.Marker({ element: pino }).setLngLat(posicao).addTo(mapa));
      });
    },
    destacar: (escolhido) => {
      marcadores.forEach((marcador, id) => {
        marcador.getElement().dataset.ativo = String(id === escolhido);
      });
      const marcador = marcadores.get(escolhido);
      if (marcador) {
        mapa.easeTo({ center: marcador.getLngLat(), zoom: Math.max(mapa.getZoom(), 13), duration: 900 });
      }
    },
    destruir: () => mapa.remove(),
  };
}
