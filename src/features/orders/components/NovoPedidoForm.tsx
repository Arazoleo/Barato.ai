"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Campo, inputClass } from "@/features/orders/components/Campo";
import { ChoiceChip } from "@/features/onboarding/components/chat/ChoiceChip";
import type { PedidoInicial } from "@/features/demand/lib/pedidoDaProposta";
import type { PedidoDetalhado } from "@/features/orders/lib/buscarPedido";
import type { Unidade } from "@/features/quotes/types";
import { PrecoJusto } from "@/features/prices/components/PrecoJusto";
import { PreencherPedido } from "@/features/orders/components/PreencherPedido";
import { categorias, formasPagamento } from "@/features/orders/lib/catalogos";
import { MAX_ITENS, MAX_PRODUTO } from "@/features/orders/lib/limites";
import type { PedidoLido } from "@/features/orders/lib/montarPedido";
import { postJson } from "@/features/orders/lib/postJson";

interface ItemForm {
  id: number;
  produto: string;
  quantidade: string;
  unidade: Unidade;
  precoMax: string;
}

const unidades: { value: Unidade; label: string }[] = [
  { value: "kg", label: "kg" },
  { value: "l", label: "litro" },
  { value: "un", label: "unidade" },
];

const cardClass = "rounded-2xl border border-slate-200 bg-superficie p-4 sm:p-5";

const itemVazio = (id: number): ItemForm => ({ id, produto: "", quantidade: "", unidade: "kg", precoMax: "" });

interface NovoPedidoFormProps {
  hoje: string;
  /** Quantos fornecedores cadastrados recebem o pedido, por categoria. */
  fornecedores: Record<string, number>;
  /** Pedido que o dono quer repetir, ou o começo vindo de uma proposta do radar. */
  anterior: (PedidoInicial & Partial<Pick<PedidoDetalhado, "formasPagamento" | "maxRodadas">>) | null;
  /** Proposta do radar que originou o pedido: a cotação vai só para o fornecedor dela. */
  propostaId?: string;
}

export function NovoPedidoForm({ hoje, fornecedores, anterior, propostaId }: NovoPedidoFormProps) {
  const router = useRouter();
  const [categoria, setCategoria] = useState(anterior?.categoria ?? "");
  const [itens, setItens] = useState<ItemForm[]>(
    () =>
      (anterior?.itens.length ? anterior.itens : null)?.map((item, id) => ({
        id,
        produto: item.produto,
        quantidade: item.quantidade === null ? "" : String(item.quantidade),
        unidade: item.unidade,
        precoMax: item.precoMax === null ? "" : String(item.precoMax),
      })) ?? [itemVazio(0)],
  );
  const [proximoId, setProximoId] = useState(itens.length);
  const [entregaAte, setEntregaAte] = useState("");
  const [formas, setFormas] = useState<string[]>(anterior?.formasPagamento ?? []);
  const [maxRodadas, setMaxRodadas] = useState(String(anterior?.maxRodadas ?? 2));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const alcance = fornecedores[categoria] ?? 0;

  const alterarItem = (id: number, dados: Partial<ItemForm>) =>
    setItens((atual) => atual.map((item) => (item.id === id ? { ...item, ...dados } : item)));

  const adicionarItem = () => {
    setItens((atual) => [...atual, itemVazio(proximoId)]);
    setProximoId((id) => id + 1);
  };

  const alternarForma = (forma: string) =>
    setFormas((atual) => (atual.includes(forma) ? atual.filter((f) => f !== forma) : [...atual, forma]));

  const preencher = (lido: PedidoLido) => {
    setErro(null);
    setCategoria(lido.categoria);
    setItens(
      lido.itens.map((item, i) => ({
        id: proximoId + i,
        produto: item.produto,
        quantidade: item.quantidade?.toString() ?? "",
        unidade: item.unidade,
        precoMax: item.precoMax?.toString() ?? "",
      })),
    );
    setProximoId((id) => id + lido.itens.length);
    if (lido.entregaAte) {
      setEntregaAte(lido.entregaAte);
    }
    if (lido.formasPagamento.length > 0) {
      setFormas(lido.formasPagamento);
    }
  };

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (formas.length === 0) {
      setErro("Selecione ao menos uma forma de pagamento.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const { token } = await postJson<{ token: string }>("/api/orders", {
        categoria,
        itens: itens.map(({ produto, quantidade, unidade, precoMax }) => ({
          produto,
          quantidade: Number(quantidade),
          unidade,
          precoMax: Number(precoMax),
        })),
        entregaAte,
        formasPagamento: formas,
        maxRodadas: Number(maxRodadas),
        propostaId,
      });
      router.push(`/orders/${token}`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível enviar o pedido.");
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-5">
      <PreencherPedido aoLer={preencher} />

      <section className={cardClass}>
        <Campo label="Categoria" className="block">
          <select required value={categoria} onChange={(e) => setCategoria(e.target.value)} className={inputClass}>
            <option value="" disabled>
              Selecione
            </option>
            {categorias.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Campo>
        <p role="status" className="mt-2 text-sm text-slate-600 empty:hidden">
          {categoria &&
            (alcance === 0
              ? "Nenhum fornecedor cadastrado atende esta categoria no seu estado. Envie o pedido e convide alguém na próxima tela."
              : `${alcance} ${alcance === 1 ? "fornecedor recebe" : "fornecedores recebem"} esta cotação. Você pode convidar mais depois de enviar.`)}
        </p>
      </section>

      <section className={`${cardClass} space-y-4`}>
        <h2 className="font-semibold text-titulo">Itens</h2>
        <p className="text-xs text-slate-500">
          Informe quanto aceita pagar por kg, litro ou unidade já entregue, com o frete incluído. Os fornecedores não
          veem esse valor.
        </p>
        <ul className="divide-y divide-slate-100">
          {itens.map((item, indice) => (
            <li key={item.id} className="grid grid-cols-6 items-end gap-3 py-3 sm:grid-cols-12">
              <Campo label="Produto" className="col-span-6 sm:col-span-4">
                <input
                  required
                  minLength={2}
                  maxLength={MAX_PRODUTO}
                  value={item.produto}
                  onChange={(e) => alterarItem(item.id, { produto: e.target.value })}
                  placeholder="Ex: Tomate italiano"
                  className={inputClass}
                />
              </Campo>
              <Campo label="Quantidade" className="col-span-3 sm:col-span-2">
                <input
                  required
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={item.quantidade}
                  onChange={(e) => alterarItem(item.id, { quantidade: e.target.value })}
                  className={inputClass}
                />
              </Campo>
              <Campo label="Unidade" className="col-span-3 sm:col-span-2">
                <select
                  value={item.unidade}
                  onChange={(e) => alterarItem(item.id, { unidade: e.target.value as Unidade })}
                  className={inputClass}
                >
                  {unidades.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Máximo entregue (R$)" className="col-span-5 sm:col-span-3">
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={item.precoMax}
                  onChange={(e) => alterarItem(item.id, { precoMax: e.target.value })}
                  className={inputClass}
                />
              </Campo>
              <Button
                variant="ghost"
                aria-label={`Remover item ${indice + 1}`}
                disabled={itens.length === 1}
                onClick={() => setItens((atual) => atual.filter((i) => i.id !== item.id))}
                className="col-span-1 px-2"
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
              <PrecoJusto
                produto={item.produto}
                unidade={item.unidade}
                precoMax={item.precoMax}
                onUsar={(precoMax) => alterarItem(item.id, { precoMax })}
              />
            </li>
          ))}
        </ul>
        <Button variant="secondary" onClick={adicionarItem} disabled={itens.length >= MAX_ITENS}>
          <Plus className="size-4" aria-hidden />
          Adicionar item
        </Button>
      </section>

      <section className={`${cardClass} space-y-4`}>
        <h2 className="font-semibold text-titulo">Limites</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Receber até">
            <input
              required
              type="date"
              min={hoje}
              value={entregaAte}
              onChange={(e) => setEntregaAte(e.target.value)}
              className={inputClass}
            />
          </Campo>
          <Campo label="Máximo de rodadas de negociação">
            <input
              required
              type="number"
              min="0"
              max="10"
              value={maxRodadas}
              onChange={(e) => setMaxRodadas(e.target.value)}
              className={inputClass}
            />
            <span className="text-xs text-slate-500">Quantas vezes pedimos condições melhores a cada fornecedor. Use 0 para não negociar.</span>
          </Campo>
        </div>
        {/* Grupo com role="group" (WCAG ARIA17), equivalente a fieldset/legend para leitores de tela:
            o avaliador AMAWeb acusa o fieldset como "sem descrição" mesmo com o legend correto. */}
        <div role="group" aria-labelledby="formas-pagamento-titulo">
          <span id="formas-pagamento-titulo" className="text-xs font-medium text-slate-600">
            Formas de pagamento aceitas
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {formasPagamento.map((forma) => (
              <ChoiceChip
                key={forma.value}
                option={forma}
                multiple
                selected={formas.includes(forma.value)}
                onClick={() => alternarForma(forma.value)}
              />
            ))}
          </div>
        </div>
      </section>

      {erro && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {erro}
        </p>
      )}
      <Button type="submit" disabled={enviando} className="w-full py-3 sm:w-auto sm:px-6">
        {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
        {enviando ? "Enviando..." : propostaId ? "Enviar ao fornecedor" : "Enviar aos fornecedores"}
      </Button>
    </form>
  );
}
