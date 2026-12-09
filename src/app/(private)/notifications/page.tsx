import type { Metadata } from "next";
import { AtualizarSozinho } from "@/components/ui/AtualizarSozinho";
import { exigirConta } from "@/features/account/lib/sessao";
import { ListaNotificacoes } from "@/features/notifications/components/ListaNotificacoes";
import { MarcarVistas } from "@/features/notifications/components/MarcarVistas";
import { buscarNotificacoes, buscarPreferenciaEmail } from "@/features/notifications/lib/buscarNotificacoes";

export const metadata: Metadata = { title: "Notificações | Grupo Barato.ai" };

export default async function NotificacoesPage() {
  const conta = await exigirConta("/notifications");
  const [notificacoes, preferenciaEmail] = await Promise.all([
    buscarNotificacoes(conta),
    conta.tipo === "restaurante" ? buscarPreferenciaEmail(conta.id) : Promise.resolve(null),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <AtualizarSozinho />
      <MarcarVistas ultima={notificacoes[0]?.id ?? null} />
      <h1 className="text-2xl font-bold tracking-tight text-titulo sm:text-3xl">Notificações</h1>
      <ListaNotificacoes
        tipoConta={conta.tipo}
        notificacoes={notificacoes}
        vistasEm={conta.notificacoes_vistas_em}
        preferenciaEmail={preferenciaEmail}
      />
    </div>
  );
}
