"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { Campo, inputClass } from "@/features/orders/components/Campo";

interface CampoSenhaProps extends Omit<React.ComponentProps<"input">, "type" | "onChange"> {
  label: string;
  onChange: (senha: string) => void;
}

/** Campo de senha com botão de mostrar e ocultar. */
export function CampoSenha({ label, onChange, ...props }: CampoSenhaProps) {
  const [visivel, setVisivel] = useState(false);
  const Icone = visivel ? EyeOff : Eye;
  return (
    <div className="relative">
      <Campo label={label} className="block">
        <input
          {...props}
          required
          type={visivel ? "text" : "password"}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClass, "pr-11")}
        />
      </Campo>
      <button
        type="button"
        aria-label={`${visivel ? "Ocultar" : "Mostrar"}: ${label}`}
        onClick={() => setVisivel(!visivel)}
        className="absolute right-1 bottom-0.5 grid size-9 place-items-center rounded-lg text-slate-500 hover:text-titulo focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none"
      >
        <Icone className="size-4" aria-hidden />
      </button>
    </div>
  );
}
