import { categorias, formasPagamento, rotulos } from "@/features/orders/lib/catalogos";
import { formatarCentavos, formatarDia } from "@/features/orders/lib/formato";

export interface DadosEmailMelhorOferta {
  restaurante: string;
  categoria: string;
  fornecedor: string;
  custoRealCentavos: number;
  limiteCentavos: number;
  dataEntrega: string | null;
  formasPagamento: string[];
  linkPedido: string;
}

export interface EmailMontado {
  assunto: string;
  html: string;
  texto: string;
}

function escapeHtml(valor: string): string {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Monta assunto, HTML e versão texto puro do e-mail de nova melhor oferta. */
export function montarEmailMelhorOferta(dados: DadosEmailMelhorOferta): EmailMontado {
  const nomeCategoria = rotulos(categorias, [dados.categoria]);
  const custoFormatado = formatarCentavos(dados.custoRealCentavos);
  const economiaCentavos = Math.max(0, dados.limiteCentavos - dados.custoRealCentavos);
  const economiaFormatada = economiaCentavos > 0 ? formatarCentavos(economiaCentavos) : null;
  const entrega = dados.dataEntrega ? formatarDia(dados.dataEntrega) : "A combinar";
  const pagamento = rotulos(formasPagamento, dados.formasPagamento);

  const assunto = economiaFormatada
    ? `Nova melhor oferta para ${nomeCategoria}: ${custoFormatado} (economia de ${economiaFormatada})`
    : `Nova melhor oferta para ${nomeCategoria}: ${custoFormatado}`;

  const texto = [
    `Olá, ${dados.restaurante}!`,
    "",
    `Chegou uma nova melhor oferta para a sua cotação de ${nomeCategoria}:`,
    `- Fornecedor: ${dados.fornecedor}`,
    `- Custo real (com frete): ${custoFormatado}`,
    ...(economiaFormatada ? [`- Economia em relação ao seu limite: ${economiaFormatada}`] : []),
    `- Entrega prevista: ${entrega}`,
    `- Pagamento: ${pagamento}`,
    "",
    `Ver oferta e aprovar: ${dados.linkPedido}`,
    "",
    "Você pode desativar estes avisos na página de Notificações do Barato.ai.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Inter,system-ui,-apple-system,sans-serif;color:#0b1b3f;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background:#0b1b3f;padding:20px 24px;color:#ffffff;">
          <span style="display:inline-block;background:#ea620a;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px;">
            Nova melhor oferta
          </span>
          <h1 style="margin:12px 0 0;font-size:20px;line-height:1.3;">
            ${escapeHtml(nomeCategoria)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 16px;font-size:14px;color:#475569;">
            Olá, <strong style="color:#0b1b3f;">${escapeHtml(dados.restaurante)}</strong>! Um fornecedor assumiu o 1º lugar no ranking pelo custo real:
          </p>
          <div style="background:#eef4ff;border:1px solid #bcd0ff;border-radius:12px;padding:16px;margin-bottom:20px;">
            <div style="font-size:12px;color:#475569;">Custo real já entregue</div>
            <div style="font-size:28px;font-weight:700;color:#0b1b3f;margin-top:4px;">${escapeHtml(custoFormatado)}</div>
            ${
              economiaFormatada
                ? `<div style="margin-top:6px;font-size:13px;font-weight:600;color:#047857;">${escapeHtml(economiaFormatada)} abaixo do seu limite</div>`
                : ""
            }
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;border-collapse:collapse;margin-bottom:24px;">
            <tr>
              <td style="padding:8px 0;color:#64748b;border-bottom:1px solid #f1f5f9;">Fornecedor</td>
              <td style="padding:8px 0;text-align:right;font-weight:600;color:#0b1b3f;border-bottom:1px solid #f1f5f9;">${escapeHtml(dados.fornecedor)}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#64748b;border-bottom:1px solid #f1f5f9;">Entrega prevista</td>
              <td style="padding:8px 0;text-align:right;font-weight:600;color:#0b1b3f;border-bottom:1px solid #f1f5f9;">${escapeHtml(entrega)}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#64748b;">Pagamento</td>
              <td style="padding:8px 0;text-align:right;font-weight:600;color:#0b1b3f;">${escapeHtml(pagamento)}</td>
            </tr>
          </table>
          <a href="${escapeHtml(dados.linkPedido)}" style="display:inline-block;background:#2557e6;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:12px;">
            Ver oferta e aprovar
          </a>
          <p style="margin:24px 0 0;font-size:12px;color:#64748b;">
            Você recebeu este aviso porque ativou notificações por e-mail no Barato.ai. Para desativar, acesse a página de Notificações.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { assunto, html, texto };
}
