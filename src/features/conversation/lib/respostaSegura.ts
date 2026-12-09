export const MARCADOR_PROPOSTA = "{proposta}";

const TAMANHO_MAXIMO = 500;

const DINHEIRO = /R\$\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(?:reais|real|conto|pila)/gi;
const NUMERO = /\d[\d.,]*/g;

/** "1" por extenso fica de fora: "um" e "uma" também são artigos. */
const POR_EXTENSO =
  /(?<!\p{L})(?:dois|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dez[ea]sseis|dez[ea]ssete|dezoito|dez[ea]nove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|quinhentos|mil|metade|dobro|triplo)(?!\p{L})|%/iu;

/** Fechar compra é do dono; concorrente, limite e orçamento nunca são citados. */
const PROIBIDO =
  /fechad|fechamos|fechar (?:o |a )?(?:pedido|compra|neg[óo]cio)|confirmad|aprovad|garant|concorr|outr[oa]s? (?:fornecedor|oferta|proposta|cota)|mais barat|(?:melhor|menor) (?:pre[çc]o|oferta|proposta)|limite|or[çc]amento|m[áa]xim|teto|https?:|www\./i;

const normalizar = (numero: string) =>
  Number(numero.replace(/[.,]+$/, "").replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", "."));

const numerosDe = (texto: string) => (texto.match(NUMERO) ?? []).map(normalizar);
const valoresDe = (texto: string) => [...texto.matchAll(DINHEIRO)].map(([, a, b]) => normalizar(a ?? b));

/** Verdadeiro se todo número e valor em reais do texto aparece nos fatos. */
export function soNumerosDosFatos(texto: string, fatos: string): boolean {
  const numeros = new Set(numerosDe(fatos));
  const valores = new Set(valoresDe(fatos));
  return (
    numerosDe(texto).every((numero) => numeros.has(numero)) &&
    valoresDe(texto).every((valor) => valores.has(valor)) &&
    !POR_EXTENSO.test(texto)
  );
}

interface Regras {
  /** Textos de onde a IA pode copiar números: a cotação e a oferta registrada. */
  fatos: string;
  /** Valores da contraproposta, colocados pelo código no lugar do marcador. */
  proposta?: string;
}

/** Devolve o texto pronto para enviar, ou nulo se ele disser algo que o código não autorizou. */
export function respostaSegura(texto: string, { fatos, proposta }: Regras): string | null {
  const limpo = texto.trim();
  const partes = limpo.split(MARCADOR_PROPOSTA);
  if (partes.length !== (proposta ? 2 : 1) || limpo.length === 0 || limpo.length > TAMANHO_MAXIMO) {
    return null;
  }
  const escrito = partes.join(" ");
  const autorizado = soNumerosDosFatos(escrito, fatos) && !/[{}]/.test(escrito) && !PROIBIDO.test(escrito);
  return autorizado ? partes.join(proposta ?? "") : null;
}
