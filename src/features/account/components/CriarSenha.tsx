import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/cn";
import { CampoSenha } from "@/features/account/components/CampoSenha";
import { regrasDaSenha } from "@/features/account/lib/senha";

interface CriarSenhaProps {
  senha: string;
  repetida: string;
  onSenha: (senha: string) => void;
  onRepetida: (senha: string) => void;
}

/** Senha nova, com as regras marcadas enquanto a pessoa digita. */
export function CriarSenha({ senha, repetida, onSenha, onRepetida }: CriarSenhaProps) {
  const atendidas = regrasDaSenha.filter(({ atende }) => atende(senha)).length;
  const completa = atendidas === regrasDaSenha.length;
  return (
    <div className="space-y-3">
      <CampoSenha
        label="Senha"
        value={senha}
        onChange={onSenha}
        maxLength={72}
        autoComplete="new-password"
        aria-describedby="regras-da-senha"
      />
      <div className="flex gap-1" aria-hidden>
        {regrasDaSenha.map(({ texto }, i) => (
          <span
            key={texto}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              i >= atendidas ? "bg-slate-200" : completa ? "bg-emerald-500" : "bg-accent-500",
            )}
          />
        ))}
      </div>
      <ul id="regras-da-senha" className="grid gap-1 text-sm sm:grid-cols-2">
        {regrasDaSenha.map(({ texto, atende }) => {
          const ok = atende(senha);
          const Icone = ok ? Check : Circle;
          return (
            <li key={texto} className={cn("flex items-center gap-2", ok ? "text-emerald-700" : "text-slate-600")}>
              <Icone className="size-4 shrink-0" aria-hidden />
              {texto}
              {ok && <span className="sr-only">: ok</span>}
            </li>
          );
        })}
      </ul>
      <CampoSenha
        label="Repita a senha"
        value={repetida}
        onChange={onRepetida}
        maxLength={72}
        autoComplete="new-password"
      />
    </div>
  );
}
