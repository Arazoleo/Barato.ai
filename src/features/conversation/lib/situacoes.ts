/** O que dizer ao fornecedor: o objetivo vai para a IA; o texto fixo sai se ela falhar. */
export interface Situacao {
  objetivo: string;
  textoFixo: string;
  /** Valores da contraproposta, colocados pelo código. */
  proposta?: string;
  /** A IA pode não responder a um simples "ok" ou "valeu". */
  podeSilenciar?: boolean;
}

export const FALHA_NA_LEITURA = "Desculpa, não consegui ler sua mensagem agora. Pode mandar de novo daqui a pouco?";
export const ARQUIVO_NAO_ACEITO = "Não consigo abrir esse arquivo. Pode mandar em texto, áudio, foto ou PDF?";

const lista = new Intl.ListFormat("pt-BR");

export const faltaInformar = (faltando: string[]): Situacao => ({
  objetivo: `Pergunte só o que falta para completar a oferta: ${lista.format(faltando)}.`,
  textoFixo: `Anotado, obrigado! Só falta me passar: ${lista.format(faltando)}.`,
});

const ENCAIXE_DA_PROPOSTA =
  "Escreva {proposta} exatamente uma vez, no lugar do que você pede: o sistema troca por um texto como \"Tomate a R$ ... (20 kg) e frete a R$ ...\". Exemplo de encaixe: \"Consegue fazer {proposta}?\". Diga, com suas palavras, que se não der ele pode falar até onde chega.";

export const contraproposta = (proposta: string, textoFixo: string, cobrir = false): Situacao => ({
  objetivo: cobrir
    ? `Agradeça pela oferta e conte que chegou uma condição mais em conta. Sem dizer de quem e sem escrever valores, pergunte se ele consegue cobrir. ${ENCAIXE_DA_PROPOSTA}`
    : `Agradeça pela oferta e peça uma condição melhor. ${ENCAIXE_DA_PROPOSTA}`,
  textoFixo,
  proposta,
});

/** O dono recusou a oferta: é o bot que volta a chamar o fornecedor. */
export const pedidoDoDono = (proposta: string, textoFixo: string): Situacao => ({
  objetivo: `Ele não escreveu nada agora: é você que volta a falar com ele. Conte que o restaurante viu a oferta e perguntou se dá para melhorar. ${ENCAIXE_DA_PROPOSTA}`,
  textoFixo,
  proposta,
});

export const OFERTA_REGISTRADA: Situacao = {
  objetivo: "Diga que anotou a oferta, que o restaurante vai avaliar e que você avisa por aqui.",
  textoFixo: "Anotado, obrigado! O restaurante vai avaliar e eu te aviso por aqui.",
};

export const RECUSA: Situacao = {
  objetivo: "Ele não vai melhorar a oferta. Diga que tudo bem e que a oferta atual continua valendo. Não insista.",
  textoFixo: "Tudo bem, obrigado pela resposta! Sua oferta continua valendo.",
};

/** Saudação, pergunta ou adiamento: `pendencia` é o que ainda se espera dele. */
export const conversaSolta = (pendencia: string): Situacao => ({
  objetivo: `Responda ao que ele disse. Contexto: ${pendencia} Só lembre isso se couber na conversa; se ele pediu um tempo, diga que espera.`,
  textoFixo: "Certo! Qualquer coisa, é só me chamar por aqui.",
  podeSilenciar: true,
});

export const duvida = (duvidas: string[]): Situacao => ({
  objetivo: `A oferta ficou ambígua e não foi registrada. Faça uma pergunta curta para esclarecer: ${duvidas.join("; ")}.`,
  textoFixo:
    "Não entendi bem essa parte. Pode me passar o preço e quanto vem na embalagem de cada item?",
});

export const perguntarCotacao = (cotacoes: string[][]): string =>
  [
    "Tenho mais de uma cotação aberta com você:",
    "",
    ...cotacoes.map((produtos) => `• ${lista.format(produtos)}`),
    "",
    "De qual você está falando? Me responda marcando a mensagem da cotação, por favor.",
  ].join("\n");

export const COMPRA_FECHADA: Situacao = {
  objetivo:
    "A compra com ele já foi decidida pelo restaurante. Para detalhes da entrega ou mudanças, ele deve falar direto com o contato que recebeu na mensagem do pedido. Você não tem como alterar nada.",
  textoFixo: "Para combinar os detalhes, é só falar direto com o contato do restaurante que te mandei no pedido.",
  podeSilenciar: true,
};

export const SEM_COTACAO: Situacao = {
  objetivo:
    "Não há cotação aberta com ele: a última já terminou, ou ainda não houve nenhuma. Diga que chama por aqui quando surgir uma. Não registre ofertas.",
  textoFixo: "No momento não tenho cotação aberta com você, mas te chamo por aqui quando surgir uma!",
  podeSilenciar: true,
};
