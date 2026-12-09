import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { buttonClass } from "@/components/ui/Button";
import { linkDeEntrada } from "@/features/account/lib/destino";
import { buscarConta } from "@/features/account/lib/sessao";
import { AceitarConvite } from "@/features/invites/components/AceitarConvite";
import { buscarConvite } from "@/features/invites/lib/convite";
import { linkDoConvite } from "@/features/invites/lib/texto";
import { categorias, rotulos } from "@/features/orders/lib/catalogos";

export const metadata: Metadata = {
  title: "Convite para cotar | Grupo Barato.ai",
  description: "Um restaurante quer receber o seu preço. A cotação chega no seu WhatsApp.",
  robots: { index: false },
};

export default async function ConvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [convite, conta] = await Promise.all([buscarConvite(token), buscarConta()]);

  return (
    <AppShell>
      <div className="grid h-full place-items-center overflow-y-auto">
        <div className="max-w-xl space-y-6 px-4 py-6 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-titulo sm:text-4xl">
            {convite
              ? `Um restaurante quer cotar ${rotulos(categorias, [convite.categoria]).toLowerCase()} com você`
              : "Este convite não vale mais"}
          </h1>
          {!convite && <p className="text-slate-600">O pedido já foi encerrado. Peça um novo convite ao restaurante.</p>}
          {convite && (
            <p className="text-slate-600">
              Entrega em {convite.municipio}/{convite.uf}. O pedido chega no WhatsApp do seu cadastro, e você responde por
              lá com o seu preço.
            </p>
          )}
          {convite && conta?.tipo === "fornecedor" && <AceitarConvite token={token} />}
          {convite && conta?.tipo === "restaurante" && (
            <p className="rounded-2xl border border-slate-200 bg-superficie p-4 text-sm text-slate-600">
              Este convite é para fornecedores, e você entrou como restaurante. Mande o link para quem vai cotar.
            </p>
          )}
          {convite && !conta && (
            <div className="flex flex-wrap justify-center gap-3">
              <Link href={`/?convite=${token}`} className={buttonClass("primary", "px-6 py-3 text-base")}>
                Cadastrar minha empresa
              </Link>
              <Link href={linkDeEntrada(linkDoConvite(token))} className={buttonClass("secondary", "px-6 py-3")}>
                Já tenho conta
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
