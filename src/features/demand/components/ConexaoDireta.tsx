"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bot, Loader2, Plus, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ChoiceChip } from "@/features/onboarding/components/chat/ChoiceChip";
import { RODADAS_PADRAO, type Conexao } from "@/features/demand/lib/conexaoDireta";
import { formasPagamento } from "@/features/orders/lib/catalogos";
import { postJson } from "@/features/orders/lib/postJson";

interface Linha {
  produto: string;
  quantidade: string;
  unidade: "kg" | "l" | "un";
  precoMax: string;
}

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-superficie px-2.5 py-2 text-sm text-titulo focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none";
const numero = (texto: string) => Number(texto.replace(",", "."));
const linhaVazia = (): Linha => ({ produto: "", quantidade: "", unidade: "kg", precoMax: "" });

interface ConexaoDiretaProps {
  propostaId: string;
  fornecedor: string;
  onFechar: () => void;
}

/**
 * Conexão direta com o fornecedor da proposta: os itens vêm das necessidades, o preço máximo do copiloto e a data do
 * que o restaurante anotou. Um clique e o agente já está conversando com ele; a tela abre a conversa.
 */
export function ConexaoDireta({ propostaId, fornecedor, onFechar }: ConexaoDiretaProps) {
  const router = useRouter();
  const [conexao, setConexao] = useState<Conexao | null>(null);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [entregaAte, setEntregaAte] = useState("");
  const [formas, setFormas] = useState<string[]>(formasPagamento.map(({ value }) => value));
  const [erro, setErro] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);

  useEffect(() => {
    fetch(`/api/needs/proposals/${propostaId}`)
      .then(async (res) => {
        const dados = (await res.json()) as Conexao & { error?: string };
        if (!res.ok) {
          throw new Error(dados.error ?? "Falha ao abrir a conexão.");
        }
        setConexao(dados);
        setEntregaAte(dados.entregaAte);
        setLinhas(
          dados.itens.length > 0
            ? dados.itens.map((item) => ({
                produto: item.produto,
                quantidade: item.quantidade === null ? "" : String(item.quantidade),
                unidade: item.unidade,
                precoMax: item.precoMax === null ? "" : item.precoMax.toFixed(2),
              }))
            : [linhaVazia()],
        );
      })
      .catch((error: unknown) => setErro(error instanceof Error ? error.message : "Falha ao abrir a conexão."));
  }, [propostaId]);

  const mudar = (indice: number, campo: keyof Linha, valor: string) =>
    setLinhas((atuais) => atuais.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha)));

  const conectar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!conexao || conectando) {
      return;
    }
    setConectando(true);
    setErro(null);
    try {
      const { token, quoteId } = await postJson<{ token: string; quoteId?: string }>("/api/orders", {
        categoria: conexao.categoria,
        itens: linhas.map((linha) => ({
          produto: linha.produto.trim(),
          quantidade: numero(linha.quantidade),
          unidade: linha.unidade,
          precoMax: numero(linha.precoMax),
        })),
        entregaAte,
        formasPagamento: formas,
        maxRodadas: RODADAS_PADRAO,
        propostaId,
      });
      router.push(quoteId ? `/conversations?c=${quoteId}` : `/orders/${token}`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não consegui conectar agora.");
      setConectando(false);
    }
  };

  return (
    <Modal titulo={`Conexão direta com ${fornecedor}`} onFechar={onFechar}>
      <p className="flex items-start gap-2 text-sm">
        <Bot className="mt-0.5 size-4 shrink-0 text-link" aria-hidden />
        O agente chama {fornecedor} no WhatsApp agora, só ele, e negocia até o seu preço máximo. Você acompanha a conversa ao
        vivo.
      </p>
      {!conexao && !erro && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Preparando o pedido com as suas necessidades…
        </p>
      )}
      {conexao && (
        <form onSubmit={conectar} className="space-y-4">
          <ul className="space-y-3">
            {linhas.map((linha, i) => (
              <li key={i} className="space-y-2 rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-2">
                  <input
                    aria-label={`Produto ${i + 1}`}
                    value={linha.produto}
                    onChange={(event) => mudar(i, "produto", event.target.value)}
                    required
                    minLength={2}
                    placeholder="Produto"
                    className={`${inputClass} font-semibold`}
                  />
                  {linhas.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Tirar ${linha.produto || `item ${i + 1}`}`}
                      onClick={() => setLinhas((atuais) => atuais.filter((_, j) => j !== i))}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                  <input
                    aria-label={`Quantidade de ${linha.produto || `item ${i + 1}`}`}
                    inputMode="decimal"
                    value={linha.quantidade}
                    onChange={(event) => mudar(i, "quantidade", event.target.value)}
                    required
                    placeholder="Quantidade"
                    className={inputClass}
                  />
                  <select
                    aria-label={`Unidade de ${linha.produto || `item ${i + 1}`}`}
                    value={linha.unidade}
                    onChange={(event) => mudar(i, "unidade", event.target.value)}
                    className={inputClass}
                  >
                    <option value="kg">kg</option>
                    <option value="l">l</option>
                    <option value="un">un</option>
                  </select>
                  <input
                    aria-label={`Preço máximo de ${linha.produto || `item ${i + 1}`}, entregue`}
                    inputMode="decimal"
                    value={linha.precoMax}
                    onChange={(event) => mudar(i, "precoMax", event.target.value)}
                    required
                    placeholder={`Até R$/${linha.unidade}`}
                    className={inputClass}
                  />
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setLinhas((atuais) => [...atuais, linhaVazia()])}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-link hover:underline"
          >
            <Plus className="size-4" aria-hidden />
            Adicionar item
          </button>
          <p className="text-xs text-slate-500">
            Preço máximo por kg, litro ou unidade, já entregue. Quando há referência, vem sugerido pelo que os fornecedores
            cobraram. O fornecedor não vê esse valor.
          </p>
          <label className="block text-xs font-medium text-slate-600">
            Receber até
            <input
              type="date"
              value={entregaAte}
              onChange={(event) => setEntregaAte(event.target.value)}
              required
              className={`${inputClass} mt-1`}
            />
          </label>
          <div role="group" aria-labelledby="conexao-pagamento">
            <span id="conexao-pagamento" className="text-xs font-medium text-slate-600">
              Formas de pagamento aceitas
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {formasPagamento.map((forma) => (
                <ChoiceChip
                  key={forma.value}
                  option={forma}
                  multiple
                  selected={formas.includes(forma.value)}
                  onClick={() =>
                    setFormas((atuais) =>
                      atuais.includes(forma.value) ? atuais.filter((f) => f !== forma.value) : [...atuais, forma.value],
                    )
                  }
                />
              ))}
            </div>
          </div>
          {erro && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {erro}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onFechar} disabled={conectando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={conectando || formas.length === 0}>
              {conectando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Zap className="size-4" aria-hidden />}
              {conectando ? "Conectando…" : "Conectar agora"}
            </Button>
          </div>
        </form>
      )}
      {!conexao && erro && (
        <>
          <p role="alert" className="text-sm font-medium text-red-600">
            {erro}
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={onFechar}>
              Fechar
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
