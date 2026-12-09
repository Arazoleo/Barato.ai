import { podeAprovar } from "@/features/negotiation/lib/contraproposta";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";

export interface ProximoPasso {
  titulo: string;
  texto: string;
  /** O dono precisa agir. Sem isso, é só esperar. */
  agir: boolean;
}

/** Diz ao dono o que fazer agora em um pedido aberto. */
export function proximoPasso({
  cotacoes,
  ranking,
  foraDoRanking,
}: Pick<PedidoDetalhado, "cotacoes" | "ranking" | "foraDoRanking">): ProximoPasso {
  if (cotacoes.length === 0) {
    return {
      titulo: "Nenhum fornecedor para este pedido",
      texto: "Ninguém cadastrado vende essa categoria no seu estado pelo WhatsApp. Convide alguém: quem aceitar recebe este pedido na hora.",
      agir: true,
    };
  }
  if (ranking.length > 0) {
    return {
      titulo: "Sua vez: escolha uma oferta",
      texto: "Aprove a melhor ou peça uma condição melhor. O agente avisa o fornecedor no WhatsApp.",
      agir: true,
    };
  }
  const naoEnviadas = cotacoes.filter(({ situacao }) => situacao === "nao_enviada");
  if (naoEnviadas.length > 0) {
    const nomes = naoEnviadas.map(({ fornecedor }) => fornecedor).join(", ");
    return {
      titulo: `A mensagem não chegou a ${nomes}`,
      texto: naoEnviadas.some(({ bloqueadaPelaTrava }) => bloqueadaPelaTrava)
        ? "O site está em modo de teste e só envia para números liberados. Libere o número do fornecedor e toque em \"Tentar enviar de novo\"."
        : "O WhatsApp do agente parece fora do ar. Espere um pouco e toque em \"Tentar enviar de novo\".",
      agir: true,
    };
  }
  if (cotacoes.some(({ situacao }) => situacao === "em_revisao")) {
    return {
      titulo: "Confira uma resposta no WhatsApp",
      texto: "O agente não conseguiu ler a última mensagem de um fornecedor. Veja qual em Conversas.",
      agir: true,
    };
  }
  if (foraDoRanking.some(({ avaliacao }) => podeAprovar(avaliacao))) {
    return {
      titulo: "Chegou uma oferta fora dos seus limites",
      texto: "Você pode aprovar assim mesmo, pedir uma condição melhor ou esperar outras ofertas.",
      agir: true,
    };
  }
  return {
    titulo: "Agora é com o agente",
    texto: "Ele já chamou os fornecedores no WhatsApp. Você não precisa fazer nada: avisamos quando chegar uma oferta.",
    agir: false,
  };
}
