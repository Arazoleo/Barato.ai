import { MapPin, MapPinOff, MessageCircle, Phone } from "lucide-react";
import { cn } from "@/lib/cn";
import type { FornecedorNoMapa } from "@/features/suppliers/lib/buscarNaReceita";
import { linkDoWhatsApp } from "@/features/demand/lib/texto";
import { maskPhone } from "@/features/onboarding/lib/fieldFormats";

const linkClass =
  "inline-flex items-center gap-1.5 rounded-lg font-semibold text-link hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none";

const kmFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

interface FornecedorProps {
  dados: FornecedorNoMapa;
  convite: string;
  /** Até quem procura, quando ele permitiu a localização. */
  km: number | null;
  ativo: boolean;
  atrasoMs: number;
  aoVerNoMapa: () => void;
}

export const idDoCard = (cnpj: string) => `fornecedor-${cnpj}`;

/** Atacadista encontrado na busca. O convite abre o WhatsApp do dono, sem enviar. */
export function Fornecedor({ dados, convite, km, ativo, atrasoMs, aoVerNoMapa }: FornecedorProps) {
  const { cnpj, nome, bairro, telefone, celular, posicao } = dados;
  return (
    <li
      id={idDoCard(cnpj)}
      style={{ animationDelay: `${atrasoMs}ms` }}
      className={cn(
        "animate-message-in space-y-1.5 rounded-2xl border bg-superficie p-4 text-sm transition-colors",
        ativo ? "border-accent-500 ring-1 ring-accent-500" : "border-slate-200",
      )}
    >
      <p className="font-semibold break-words text-titulo">{nome}</p>
      <p className="text-slate-600">
        {[km !== null && `a ${kmFmt.format(km)} km`, bairro, maskPhone(telefone)].filter(Boolean).join(" · ")}
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <a href={`tel:+55${telefone}`} aria-label={`Ligar para ${nome}`} className={linkClass}>
          <Phone className="size-4" aria-hidden />
          Ligar
        </a>
        {celular && (
          <a
            href={linkDoWhatsApp(telefone, convite)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Convidar ${nome} no WhatsApp`}
            className={linkClass}
          >
            <MessageCircle className="size-4" aria-hidden />
            Convidar
          </a>
        )}
        {posicao ? (
          <button type="button" onClick={aoVerNoMapa} aria-label={`Ver ${nome} no mapa`} className={linkClass}>
            <MapPin className="size-4" aria-hidden />
            Ver no mapa
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <MapPinOff className="size-4" aria-hidden />
            Sem localização
          </span>
        )}
      </p>
    </li>
  );
}
