const CHAVE = "barato.tema";
const DURACAO_MS = 500;

/**
 * Roda no <head>, antes da primeira pintura, para a página não piscar no tema errado.
 * Vale a escolha salva; sem ela, ou com o localStorage bloqueado, o tema do aparelho.
 */
export const scriptTemaInicial = `(function () {
  var tema = null;
  try { tema = localStorage.getItem("${CHAVE}"); } catch (e) {}
  if (tema !== "light" && tema !== "dark") {
    tema = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = tema;
})();`;

/** Troca entre claro e escuro, abrindo o novo tema em círculo a partir do botão. */
export function alternarTema(botao: HTMLElement) {
  const raiz = document.documentElement;
  const tema = raiz.dataset.theme === "dark" ? "light" : "dark";
  const aplicar = () => {
    raiz.dataset.theme = tema;
  };
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
    // Sem localStorage, o tema vale só até recarregar a página.
  }

  if (!("startViewTransition" in document) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    aplicar();
    return;
  }

  const { left, top, width, height } = botao.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document
    .startViewTransition(aplicar)
    .ready.then(() =>
      raiz.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: DURACAO_MS, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    // O navegador cancela a animação se houver outro clique; o tema muda do mesmo jeito.
    .catch(() => undefined);
}
