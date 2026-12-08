"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceChip } from "@/features/onboarding/components/chat/ChoiceChip";
import { maskCnpj } from "@/features/onboarding/lib/fieldFormats";
import type { Unidade } from "@/features/cotacoes/types";
import { PreencherPedido } from "@/features/pedidos/components/PreencherPedido";
import { categorias, formasPagamento } from "@/features/pedidos/lib/catalogos";
import { MAX_ITENS, MAX_PRODUTO } from "@/features/pedidos/lib/limites";
import type { PedidoLido } from "@/features/pedidos/lib/montarPedido";
import { postJson } from "@/features/pedidos/lib/postJson";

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

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-500 focus:outline-none";
const cardClass = "rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";

const itemVazio = (id: number): ItemForm => ({ id, produto: "", quantidade: "", unidade: "kg", precoMax: "" });

function Campo({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export function NovoPedidoForm({ hoje }: { hoje: string }) {
  const router = useRouter();
  const [cnpj, setCnpj] = useState("");
  const [categoria, setCategoria] = useState("");
  const [itens, setItens] = useState<ItemForm[]>([itemVazio(0)]);
  const [proximoId, setProximoId] = useState(1);
  const [entregaAte, setEntregaAte] = useState("");
  const [formas, setFormas] = useState<string[]>([]);
  const [maxRodadas, setMaxRodadas] = useState("2");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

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
      const { token } = await postJson<{ token: string }>("/api/pedidos", {
        cnpj,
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
      });
      router.push(`/pedidos/${token}`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível enviar o pedido.");
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-5">
      <PreencherPedido aoLer={preencher} />

      <section className={`${cardClass} grid gap-4 sm:grid-cols-2`}>
        <Campo label="CNPJ do restaurante cadastrado">
          <input
            required
            value={cnpj}
            onChange={(e) => setCnpj(maskCnpj(e.target.value))}
            placeholder="00.000.000/0000-00"
            className={inputClass}
          />
        </Campo>
        <Campo label="Categoria">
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
      </section>

      <section className={`${cardClass} space-y-4`}>
        <h2 className="font-semibold text-navy-900">Itens</h2>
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
            </li>
          ))}
        </ul>
        <Button variant="secondary" onClick={adicionarItem} disabled={itens.length >= MAX_ITENS}>
          <Plus className="size-4" aria-hidden />
          Adicionar item
        </Button>
      </section>

      <section className={`${cardClass} space-y-4`}>
        <h2 className="font-semibold text-navy-900">Limites</h2>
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
        {enviando ? "Enviando..." : "Enviar aos fornecedores"}
      </Button>
    </form>
  );
}
