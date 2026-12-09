import { NextResponse } from "next/server";
import { diaEmSaoPaulo } from "@/lib/datas";
import { enviarEmail } from "@/lib/email";
import { buscarRestaurante } from "@/features/account/lib/sessao";
import { buscarPreferenciaEmail } from "@/features/notifications/lib/buscarNotificacoes";
import { montarEmailMelhorOferta } from "@/features/notifications/lib/emailMelhorOferta";
import { semConta } from "@/features/orders/lib/acaoDoPedido";

export async function POST() {
  const restaurante = await buscarRestaurante();
  if (!restaurante) {
    return semConta();
  }

  let preferencia;
  try {
    preferencia = await buscarPreferenciaEmail(restaurante.id);
  } catch (error) {
    console.error("[notificacoes] falha ao buscar e-mail do restaurante", error);
    return NextResponse.json({ error: "Falha ao buscar o e-mail do cadastro." }, { status: 500 });
  }

  if (!preferencia?.email) {
    return NextResponse.json({ error: "Nenhum e-mail cadastrado para este restaurante." }, { status: 400 });
  }

  const base = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
  const { assunto, html, texto } = montarEmailMelhorOferta({
    restaurante: restaurante.nome,
    categoria: "carnes_aves",
    fornecedor: "Fornecedor Exemplo",
    custoRealCentavos: 28000,
    limiteCentavos: 32000,
    dataEntrega: diaEmSaoPaulo(),
    formasPagamento: ["pix", "boleto"],
    linkPedido: `${base}/dashboard`,
  });

  try {
    const resultado = await enviarEmail({
      para: preferencia.email,
      assunto: `[Teste] ${assunto}`,
      html,
      texto,
    });
    if (!resultado.enviado) {
      return NextResponse.json(
        { error: "Envio de e-mail não configurado no servidor (RESEND_API_KEY / EMAIL_FROM)." },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true, para: preferencia.email });
  } catch (error) {
    console.error("[notificacoes] falha ao enviar e-mail de teste", error);
    return NextResponse.json(
      { error: "Não foi possível enviar o e-mail de teste. Confira a chave do Resend e o e-mail de destino." },
      { status: 502 },
    );
  }
}
