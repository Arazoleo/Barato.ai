import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { EntrarForm } from "@/features/account/components/EntrarForm";
import { destinoSeguro } from "@/features/account/lib/destino";
import { buscarConta } from "@/features/account/lib/sessao";

export const metadata: Metadata = { title: "Entrar | Grupo Barato.ai" };

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ volta?: string | string[] }> }) {
  const destino = destinoSeguro((await searchParams).volta);
  if (await buscarConta()) {
    redirect(destino);
  }
  return (
    <AppShell>
      <div className="grid h-full place-items-center">
        <EntrarForm destino={destino} />
      </div>
    </AppShell>
  );
}
