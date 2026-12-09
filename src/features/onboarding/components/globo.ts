import type * as Three from "three";

/** São Paulo, de onde saem as cotações na animação. */
const ORIGEM = { lat: -23.55, lon: -46.63 };
const PONTOS = 2400;
const SEGMENTOS = 64;
const ENTRE_ARCOS_MS = 650;
const SUBIDA_MS = 1100;
const SOME_MS = 900;
const NUCLEO = 0x0a1a3f;

const LARANJA = 0xf97316;
const AZUL = 0x93b4ff;

export interface Globo {
  destruir: () => void;
}

interface Arco {
  linha: Three.Line;
  ponto: Three.Mesh;
  nasceu: number;
  /** Arco de volta: a oferta chegando. */
  volta: boolean;
  destino: Three.Vector3;
  respondeu: boolean;
}

function posicao(three: typeof Three, lat: number, lon: number, raio = 1) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new three.Vector3(-raio * Math.sin(phi) * Math.cos(theta), raio * Math.cos(phi), raio * Math.sin(phi) * Math.sin(theta));
}

/** Pontos espalhados por igual na esfera (espiral de Fibonacci). */
function esfera(three: typeof Three) {
  const coordenadas = new Float32Array(PONTOS * 3);
  const dourado = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < PONTOS; i++) {
    const y = 1 - (i / (PONTOS - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    coordenadas.set([Math.cos(dourado * i) * r, y, Math.sin(dourado * i) * r], i * 3);
  }
  const geometria = new three.BufferGeometry();
  geometria.setAttribute("position", new three.BufferAttribute(coordenadas, 3));
  return geometria;
}

/** Bolinha redonda para os pontos, que no WebGL seriam quadrados. */
function texturaRedonda(three: typeof Three) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const brilho = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  brilho.addColorStop(0, "rgba(255,255,255,1)");
  brilho.addColorStop(0.5, "rgba(255,255,255,0.9)");
  brilho.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, 64, 64);
  return new three.CanvasTexture(canvas);
}

/** Destino perto o bastante para o arco parecer regional, longe o bastante para aparecer. */
function destinoAleatorio(three: typeof Three) {
  const lat = ORIGEM.lat + (Math.random() - 0.5) * 70;
  const lon = ORIGEM.lon + (Math.random() - 0.5) * 90;
  return posicao(three, lat, lon);
}

function curva(three: typeof Three, de: Three.Vector3, para: Three.Vector3) {
  const altura = 1 + de.distanceTo(para) * 0.45;
  const meio = de.clone().add(para).normalize().multiplyScalar(altura);
  return new three.QuadraticBezierCurve3(de, meio, para).getPoints(SEGMENTOS);
}

/**
 * Globo de pontos girando, com cotações (laranja) saindo de São Paulo e ofertas (azul) voltando.
 * Inspirado nos exemplos de pontos e curvas do three.js. Lança erro se o navegador não tiver WebGL.
 */
export async function criarGlobo(container: HTMLElement, semMovimento: boolean): Promise<Globo> {
  const three = await import("three");
  const renderer = new three.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const cena = new three.Scene();
  const camera = new three.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.z = 3.4;

  const mundo = new three.Group();
  cena.add(mundo);

  const textura = texturaRedonda(three);
  const pontos = new three.Points(
    esfera(three),
    new three.PointsMaterial({ color: AZUL, size: 0.022, map: textura, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  mundo.add(pontos);
  // Núcleo escuro: esconde o brilho e os arcos que passam por trás.
  mundo.add(new three.Mesh(new three.SphereGeometry(0.985, 64, 64), new three.MeshBasicMaterial({ color: NUCLEO })));

  // Brilho da borda: esfera por trás, mais clara onde a superfície fica de lado para a câmera.
  const atmosfera = new three.Mesh(
    new three.SphereGeometry(1.08, 64, 64),
    new three.ShaderMaterial({
      side: three.BackSide,
      transparent: true,
      depthWrite: false,
      blending: three.AdditiveBlending,
      vertexShader: "varying vec3 n; void main() { n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec3 n; void main() { float i = pow(0.6 - dot(n, vec3(0.0, 0.0, 1.0)), 4.0); gl_FragColor = vec4(0.23, 0.43, 0.96, 1.0) * i * 0.8; }",
    }),
  );
  cena.add(atmosfera);

  const origem = posicao(three, ORIGEM.lat, ORIGEM.lon);
  const casa = new three.Mesh(new three.SphereGeometry(0.03, 16, 16), new three.MeshBasicMaterial({ color: LARANJA }));
  casa.position.copy(origem);
  mundo.add(casa);
  const anel = new three.Mesh(
    new three.RingGeometry(0.045, 0.05, 48),
    new three.MeshBasicMaterial({ color: LARANJA, transparent: true, side: three.DoubleSide }),
  );
  anel.position.copy(origem.clone().multiplyScalar(1.001));
  anel.lookAt(origem.clone().multiplyScalar(2));
  mundo.add(anel);

  // São Paulo de frente, levemente à direita; o globo balança sem nunca escondê-la.
  const giroBase = -Math.atan2(origem.x, origem.z) - 0.3;
  mundo.rotation.y = giroBase;
  mundo.rotation.x = -0.3;

  const arcos: Arco[] = [];
  const geometriaDoPonto = new three.SphereGeometry(0.016, 12, 12);

  const lancar = (de: Three.Vector3, para: Three.Vector3, volta: boolean, agora: number) => {
    const geometria = new three.BufferGeometry().setFromPoints(curva(three, de, para));
    geometria.setDrawRange(0, 0);
    const cor = volta ? AZUL : LARANJA;
    const linha = new three.Line(geometria, new three.LineBasicMaterial({ color: cor, transparent: true, opacity: 0.9 }));
    const ponto = new three.Mesh(geometriaDoPonto, new three.MeshBasicMaterial({ color: cor, transparent: true }));
    ponto.visible = false;
    ponto.position.copy(para);
    mundo.add(linha, ponto);
    arcos.push({ linha, ponto, nasceu: agora, volta, destino: para, respondeu: volta });
  };

  const animar = (agora: number) => {
    for (const arco of [...arcos]) {
      const idade = agora - arco.nasceu;
      const subida = Math.min(1, idade / SUBIDA_MS);
      arco.linha.geometry.setDrawRange(0, Math.ceil(subida * (SEGMENTOS + 1)));
      arco.ponto.visible = subida === 1;
      const material = arco.linha.material as Three.LineBasicMaterial;
      const sumindo = Math.max(0, (idade - SUBIDA_MS - 400) / SOME_MS);
      material.opacity = 0.9 * (1 - sumindo);
      (arco.ponto.material as Three.MeshBasicMaterial).opacity = 1 - sumindo;
      // Parte dos fornecedores responde: um arco azul volta para o restaurante.
      if (!arco.respondeu && subida === 1 && idade > SUBIDA_MS + 300) {
        arco.respondeu = true;
        if (Math.random() < 0.6) {
          lancar(arco.destino, origem, true, agora);
        }
      }
      if (sumindo >= 1) {
        mundo.remove(arco.linha, arco.ponto);
        arco.linha.geometry.dispose();
        material.dispose();
        (arco.ponto.material as Three.Material).dispose();
        arcos.splice(arcos.indexOf(arco), 1);
      }
    }
  };

  const ajustar = () => {
    const { clientWidth: largura, clientHeight: altura } = container;
    renderer.setSize(largura, altura, false);
    camera.aspect = largura / Math.max(altura, 1);
    camera.updateProjectionMatrix();
  };
  const observador = new ResizeObserver(ajustar);
  observador.observe(container);
  ajustar();

  // O mouse inclina o globo de leve.
  const alvo = { x: 0, y: 0 };
  const mover = (evento: PointerEvent) => {
    alvo.x = (evento.clientY / innerHeight - 0.5) * 0.25;
    alvo.y = (evento.clientX / innerWidth - 0.5) * 0.4;
  };

  let quadro = 0;
  let ultimoArco = 0;
  const desenhar = (agora: number) => {
    if (!document.hidden) {
      mundo.rotation.y = giroBase + Math.sin(agora / 6000) * 0.45;
      cena.rotation.x += (alvo.x - cena.rotation.x) * 0.04;
      cena.rotation.y += (alvo.y - cena.rotation.y) * 0.04;
      const pulso = (agora % 1600) / 1600;
      anel.scale.setScalar(1 + pulso * 3);
      (anel.material as Three.MeshBasicMaterial).opacity = 1 - pulso;
      if (agora - ultimoArco > ENTRE_ARCOS_MS) {
        ultimoArco = agora;
        lancar(origem, destinoAleatorio(three), false, agora);
      }
      animar(agora);
      renderer.render(cena, camera);
    }
    quadro = requestAnimationFrame(desenhar);
  };

  if (semMovimento) {
    // Uma imagem parada, com alguns arcos já desenhados.
    for (let i = 0; i < 6; i++) {
      lancar(origem, destinoAleatorio(three), i % 3 === 2, 0);
    }
    animar(SUBIDA_MS);
    renderer.render(cena, camera);
  } else {
    addEventListener("pointermove", mover);
    quadro = requestAnimationFrame(desenhar);
  }

  return {
    destruir: () => {
      cancelAnimationFrame(quadro);
      removeEventListener("pointermove", mover);
      observador.disconnect();
      cena.traverse((objeto) => {
        if (objeto instanceof three.Mesh || objeto instanceof three.Points || objeto instanceof three.Line) {
          objeto.geometry.dispose();
          (objeto.material as Three.Material).dispose();
        }
      });
      textura.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
