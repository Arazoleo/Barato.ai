"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CampoSenha } from "@/features/account/components/CampoSenha";
import { Campo, inputClass } from "@/features/orders/components/Campo";
import { postJson } from "@/features/orders/lib/postJson";

export function EntrarForm({ destino }: { destino: string }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const entrar = async (event: React.FormEvent) => {
    event.preventDefault();
    setEntrando(true);
    setErro(null);
    try {
      await postJson("/api/account/login", { email, senha });
      // Recarrega tudo, para nenhuma tela guardar a versão sem login.
      window.location.assign(destino);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível entrar.");
      setEntrando(false);
    }
  };

  return (
    <form
      onSubmit={entrar}
      className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-superficie p-6 shadow-sm sm:p-8"
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-titulo">Entrar</h1>
        <p className="mt-1 text-sm text-slate-600">Acompanhe seus pedidos e as ofertas chegando.</p>
      </div>
      <Campo label="E-mail" className="block">
        <input
          required
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </Campo>
      <CampoSenha label="Senha" value={senha} onChange={setSenha} autoComplete="current-password" />
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
      <Button type="submit" disabled={entrando} className="w-full py-3">
        {entrando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogIn className="size-4" aria-hidden />}
        {entrando ? "Entrando..." : "Entrar"}
      </Button>
      <p className="text-center text-sm text-slate-600">
        Ainda não tem conta?{" "}
        <Link href="/" className="font-semibold text-link hover:underline">
          Fazer cadastro
        </Link>
      </p>
    </form>
  );
}
