"use client";

import { useState } from "react";
import { Copy, Loader2, MessageCircle, Phone, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { FornecedorEncontrado, NovosFornecedoresResposta } from "@/features/fornecedores/lib/buscarNaReceita";
import { maskPhone } from "@/features/onboarding/lib/fieldFormats";
import { postJson } from "@/features/pedidos/lib/postJson";

const linkClass =
  "inline-flex items-center gap-1.5 rounded-lg font-semibold text-brand-600 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none";

function Fornecedor({ dados, convite }: { dados: FornecedorEncontrado; convite: string }) {
  const { nome, bairro, telefone, celular } = dados;
  return (
    <li className="space-y-1 py-3 text-sm">
      <p className="font-medium break-words text-navy-900">{nome}</p>
      <p className="text-slate-600">{[bairro, maskPhone(telefone)].filter(Boolean).join(" · ")}</p>
      <p className="flex flex-wrap gap-4">
        <a href={`tel:+55${telefone}`} aria-label={`Ligar para ${nome}`} className={linkClass}>
          <Phone className="size-4" aria-hidden />
          Ligar
        </a>
        {celular && (
          <a
            href={`https://wa.me/55${telefone}?text=${encodeURIComponent(convite)}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Convidar ${nome} no WhatsApp`}
            className={linkClass}
          >
            <MessageCircle className="size-4" aria-hidden />
            Convidar no WhatsApp
          </a>
        )}
      </p>
    </li>
  );
}

/** Atacadistas da cidade que ainda não estão no Barato.ai. O dono convida pelo próprio telefone. */
export function NovosFornecedores({ token, categoria }: { token: string; categoria: string }) {
  const [resposta, setResposta] = useState<NovosFornecedoresResposta | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const convite = resposta
    ? `Olá! Tenho um restaurante em ${resposta.municipio} e faço cotações de ${categoria.toLowerCase()} pelo Barato.ai. ` +
      `Para receber meus próximos pedidos, é só se cadastrar: ${window.location.origin}`
    : "";

  const buscar = async () => {
    setBuscando(true);
    setErro(null);
    try {
      setResposta(await postJson<NovosFornecedoresResposta>(`/api/pedidos/${token}/fornecedores`));
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível buscar.");
    } finally {
      setBuscando(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(convite);
      setCopiado(true);
    } catch {
      setErro("Não consegui copiar o convite.");
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="font-semibold text-navy-900">Encontrar mais fornecedores</h3>
      <p className="text-sm text-slate-600">
        Atacadistas da sua cidade que ainda não estão no Barato.ai. Convide quem quiser: quem se cadastrar recebe os
        seus próximos pedidos.
      </p>
      {!resposta && (
        <Button variant="secondary" disabled={buscando} onClick={buscar}>
          {buscando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
          {buscando ? "Buscando..." : "Buscar na minha cidade"}
        </Button>
      )}
      <div role="status" className="text-sm text-slate-600">
        {resposta?.fornecedores.length === 0 && `Nenhum atacadista novo encontrado em ${resposta.municipio}.`}
        {resposta && resposta.fornecedores.length > 0 && (
          <p>
            {resposta.fornecedores.length} encontrados nos dados públicos da Receita Federal. O telefone pode estar
            desatualizado.
          </p>
        )}
      </div>
      {resposta && resposta.fornecedores.length > 0 && (
        <>
          <Button variant="secondary" onClick={copiar}>
            <Copy className="size-4" aria-hidden />
            {copiado ? "Convite copiado" : "Copiar convite"}
          </Button>
          <ul className="divide-y divide-slate-100">
            {resposta.fornecedores.map((dados) => (
              <Fornecedor key={dados.cnpj} dados={dados} convite={convite} />
            ))}
          </ul>
        </>
      )}
      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
