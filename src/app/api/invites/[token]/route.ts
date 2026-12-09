import { NextResponse } from "next/server";
import { buscarConta } from "@/features/account/lib/sessao";
import { aceitarConvite, buscarConvite } from "@/features/invites/lib/convite";

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

/** O fornecedor logado aceita o convite e recebe a cotação no WhatsApp. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const conta = await buscarConta();
    if (conta?.tipo !== "fornecedor") {
      return erro("Entre com a conta de fornecedor para continuar.", 401);
    }
    const convite = await buscarConvite((await params).token);
    if (!convite) {
      return erro("Este convite não vale mais: o pedido já foi encerrado.", 404);
    }
    switch (await aceitarConvite(convite.requestId, conta.id)) {
      case "telefone_repetido":
        return erro("Seu WhatsApp está em mais de um cadastro do Barato.ai. Use um número só seu para cotar.", 409);
      case "nao_enviada":
        return erro("Você entrou no pedido, mas o WhatsApp não enviou a cotação. Tente de novo em instantes.", 502);
      case "enviada":
        return NextResponse.json({ ok: true });
    }
  } catch (error) {
    console.error("[convite] falha ao aceitar", error);
    return erro("Falha ao aceitar o convite.", 500);
  }
}
